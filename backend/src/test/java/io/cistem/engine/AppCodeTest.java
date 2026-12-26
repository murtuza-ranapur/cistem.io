package io.cistem.engine;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.io.InputStream;

import static org.junit.jupiter.api.Assertions.*;

/**
 * The app's own code, run inside the server ({@link AppCode}), gives on every fixture what the app gives in the
 * browser. The fixtures (test/parity-fixtures.ts writes them) hold a diagram and what the app works out for it.
 */
class AppCodeTest {

    static JsonNode fixture(String name) throws Exception {
        try (InputStream in = AppCodeTest.class.getResourceAsStream(name)) { return new ObjectMapper().readTree(in); }
    }

    @ParameterizedTest
    @ValueSource(strings = { "/parity.json", "/parity-absurd.json", "/parity-async.json", "/parity-loop.json", "/parity-partitions.json", "/parity-types.json", "/parity-unreached.json" })
    void theLoadEngine(String name) throws Exception {
        JsonNode f = fixture(name), exp = f.path("expected");
        Engine.Results r = AppCode.compute(f.path("file"));
        for (var en : exp.path("nodes").properties()) {
            Engine.NodeResult got = r.nodes().get(en.getKey());
            JsonNode e = en.getValue();
            String at = name + " " + en.getKey() + " ";
            assertNotNull(got, at);
            assertEquals(e.path("load").asDouble(), got.load(), 1e-6, at + "load");
            if (e.path("cap").isNull()) assertTrue(Double.isInfinite(got.cap()), at + "cap");
            else assertEquals(e.path("cap").asDouble(), got.cap(), 1e-6, at + "cap");
            if (!e.path("util").isNull()) assertEquals(e.path("util").asDouble(), got.util(), 1e-9, at + "util");
            assertEquals(e.path("status").asText(), got.status().name(), at + "status");
            assertEquals(e.path("lat").asDouble(), got.lat(), 1e-6, at + "lat");
            assertEquals(e.path("cum").asDouble(), got.cum(), 1e-6, at + "cum");
            assertEquals(e.path("idle").asDouble(0), got.idle(), 1e-9, at + "idle");
            assertEquals(e.path("pull").asBoolean(false), got.pull(), at + "pull");
            assertEquals(e.path("lag").asDouble(0), got.lag(), 1e-6, at + "lag");
            assertEquals(e.path("lossAfter").asDouble(-1), got.lossAfter(), 1e-6, at + "lossAfter");
            assertEquals(e.path("async").asBoolean(false), got.async(), at + "async");
        }
        for (var en : exp.path("edges").properties()) assertEquals(en.getValue().asDouble(), r.edges().get(en.getKey()), 1e-6, name + " calls along " + en.getKey());
        for (var en : exp.path("crossings").properties()) assertEquals(en.getValue().asDouble(), r.crossings().get(en.getKey()), 1e-9, name + " crossing " + en.getKey());
        JsonNode v = exp.path("verdict");
        assertEquals(v.path("status").asText(), r.verdict().status().name(), name + " verdict");
        assertEquals(v.path("node").isNull() ? null : v.path("node").asText(), r.verdict().nodeId(), name + " bottleneck");
        assertEquals(v.path("lat").asDouble(), r.verdict().lat(), 1e-6, name + " path latency");
        assertEquals(v.path("asyncLat").asDouble(), r.verdict().asyncLat(), 1e-6, name + " async latency");
        assertEquals(v.path("converged").asBoolean(), r.verdict().converged(), name + " converged");
    }

    /** A service that publishes to Kafka and consumes its own topic: it settles, and does not loop. */
    @Test
    void aLoopSettles() throws Exception {
        assertTrue(AppCode.compute(fixture("/parity-loop.json").path("file")).verdict().converged());
    }

    @ParameterizedTest
    @ValueSource(strings = { "/parity.json", "/parity-loop.json", "/parity-types.json" })
    void organise(String name) throws Exception {
        JsonNode f = fixture(name);
        Layout.Result got = AppCode.organise(f.path("file"));
        JsonNode exp = f.path("expected").path("layout");
        assertEquals(exp.size(), got.positions().size(), name + " components placed");
        for (var en : exp.properties()) {
            Layout.Point p = got.positions().get(en.getKey());
            assertEquals(en.getValue().path("x").asInt(), p.x(), name + " " + en.getKey() + " x");
            assertEquals(en.getValue().path("y").asInt(), p.y(), name + " " + en.getKey() + " y");
        }
        JsonNode fr = f.path("expected").path("frames");
        assertEquals(fr.size(), got.frames().size(), name + " environments framed");
        for (var en : fr.properties()) {
            Layout.Frame g = got.frames().get(en.getKey());
            assertNotNull(g, en.getKey());
            assertEquals(en.getValue().path("x").asInt(), g.x(), en.getKey() + " x");
            assertEquals(en.getValue().path("y").asInt(), g.y(), en.getKey() + " y");
            assertEquals(en.getValue().path("w").asInt(), g.w(), en.getKey() + " width");
            assertEquals(en.getValue().path("h").asInt(), g.h(), en.getKey() + " height");
        }
    }

    /**
     * A component's description is markdown, read by a markdown parser inside the app's code. This checks that the
     * parser runs here too: a described component is taller, so what is laid out under it moves down.
     */
    @Test
    void aDescriptionIsReadAsMarkdownHereToo() throws Exception {
        String system = """
            { "version": 4, "kind": "system", "meta": { "title": "t" },
              "model": { "nodes": [ { "id": "n1", "kind": "queue", "name": "payments", "partitions": 6 } ], "edges": [],
                         "containers": [ { "id": "c1", "name": "Production", "nodes": ["n1"] } ], "links": [] },
              "layout": { "positions": {}, "frames": {} } }""";
        String markdown = "# What it does\n\n**Takes payments** and *refunds*.\n\n- over `ISO 8583`\n- [x] idempotent\n\n| a | b |\n|---|---|\n| 1 | 2 |";
        ObjectMapper om = new ObjectMapper();
        JsonNode plain = om.readTree(system);
        JsonNode described = om.readTree(system);
        ((tools.jackson.databind.node.ObjectNode) described.path("model").path("nodes").get(0)).put("description", markdown);

        int below = AppCode.organise(plain).frames().get("c1").y();
        int belowDescribed = AppCode.organise(described).frames().get("c1").y();

        // a closed card says four lines of it, each 14 high, so what is laid out under the card moves down
        assertEquals(below + 4 * 14, belowDescribed);
    }

    /** A sequence as text: read, written back, and read again over itself with its rows keeping their ids. */
    @Test
    void sequenceText() throws Exception {
        for (JsonNode c : fixture("/seq-text.json")) {
            String text = c.path("text").asText();
            Seq.Parsed p = AppCode.readSequence(text);
            assertEquals(c.path("participants"), p.model().path("participants"), "lifelines of: " + text);
            assertEquals(c.path("rows"), withoutIds(p.model().path("rows")), "rows of: " + text);
            assertEquals(c.path("errors").size(), p.errors().size(), "problems in: " + text);
            for (int i = 0; i < p.errors().size(); i++) {
                assertEquals(c.path("errors").get(i).path("line").asInt(), p.errors().get(i).line());
                assertEquals(c.path("errors").get(i).path("message").asText(), p.errors().get(i).message());
            }
            assertEquals(c.path("printed").asText(), AppCode.writeSequence(p.model()), "written: " + text);

            Seq.Parsed again = AppCode.readSequence(text);
            AppCode.keepFromBefore(p.model(), again.model());
            assertEquals(p.model().path("rows"), again.model().path("rows"), "rows keep their ids: " + text);
        }
    }

    /**
     * A version 3 file (one target for the whole diagram, a Kafka with several topics) is read as the current
     * version: each client carries its own peak, each topic is a Kafka of its own, and it carries the load it did.
     */
    @Test
    void anOldFileIsReadAsTheCurrentVersion() throws Exception {
        JsonNode f = fixture("/migrate-v3.json"), exp = f.path("expected");
        ObjectNode file = (ObjectNode) f.path("input").deepCopy();
        AppCode.read(file);
        assertEquals(4, file.path("version").asInt());
        assertFalse(file.path("model").has("targetRps"));
        assertEquals(ids(exp.path("model").path("nodes")), ids(file.path("model").path("nodes")), "components");
        assertEquals(ids(exp.path("model").path("edges")), ids(file.path("model").path("edges")), "connections");
        assertEquals(exp.path("layout").path("positions"), file.path("layout").path("positions"), "positions");
        for (JsonNode n : exp.path("model").path("nodes")) if (n.has("rps")) assertEquals(n.path("rps").asDouble(), byId(file.path("model").path("nodes"), n.path("id").asText()).path("rps").asDouble(), "peak of " + n.path("id").asText());
        assertEquals(2000, AppCode.compute(f.path("input")).nodes().get("n3").load(), 1e-9);
        assertEquals(2000, AppCode.compute(file).nodes().get("n3").load(), 1e-9);
    }

    static java.util.List<String> ids(JsonNode items) { java.util.List<String> out = new java.util.ArrayList<>(); items.forEach(i -> out.add(i.path("id").asText())); return out; }
    static JsonNode byId(JsonNode items, String id) { for (JsonNode i : items) if (i.path("id").asText().equals(id)) return i; return null; }

    static JsonNode withoutIds(JsonNode rows) {
        JsonNode copy = rows.deepCopy();
        copy.forEach(r -> ((ObjectNode) r).remove("id"));
        return copy;
    }
}
