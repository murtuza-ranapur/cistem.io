package io.cistem.engine;

import org.graalvm.polyglot.Context;
import org.graalvm.polyglot.Source;
import org.graalvm.polyglot.Value;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The app's own code, run inside the server.
 *
 * What a diagram means (the load it carries, where things go) is written once, in the app's TypeScript. The build
 * bundles the part the server needs into one script ({@code bun run build:server}, from src/server/index.ts) and this
 * class loads it and calls it. JSON text goes in and comes out; nothing else crosses over.
 *
 * One JavaScript context is shared and may be used by one thread at a time, so every call is under one lock. A call
 * takes a few milliseconds. Loading the script takes a second or two, once: {@link AppCodeWarmUp} does it as the
 * server starts, so that the first tool call does not wait for it.
 */
public final class AppCode {

    private static final String SCRIPT = "/app-code/cistem.js";
    private static final ObjectMapper om = new ObjectMapper();
    private static Value app;

    private AppCode() {}

    /** The load a system diagram carries: the app's engine, on a diagram file of any version. */
    public static Engine.Results compute(JsonNode file) {
        JsonNode r = om.readTree(call("compute", file.toString()));
        Map<String, Engine.NodeResult> nodes = new LinkedHashMap<>();
        for (var en : r.path("nodes").properties()) {
            JsonNode n = en.getValue();
            nodes.put(en.getKey(), new Engine.NodeResult(
                    n.path("load").asDouble(), orInfinite(n.path("cap")), orInfinite(n.path("util")),
                    Engine.Status.valueOf(n.path("status").asText()), n.path("lat").asDouble(), n.path("cum").asDouble(),
                    n.path("idle").asDouble(0), n.path("pull").asBoolean(false), n.path("lag").asDouble(0),
                    n.path("lossAfter").asDouble(-1), n.path("async").asBoolean(false)));
        }
        JsonNode v = r.path("verdict");
        return new Engine.Results(nodes, numbers(r.path("edges")), numbers(r.path("crossings")), new Engine.Verdict(
                Engine.Status.valueOf(v.path("status").asText()), v.path("node").isNull() ? null : v.path("node").asText(),
                v.path("lat").asDouble(), v.path("asyncLat").asDouble(), v.path("converged").asBoolean()));
    }

    /** Where Organise puts a system diagram: the app's layout, on a diagram file of any version. */
    public static Layout.Result organise(JsonNode file) {
        JsonNode r = om.readTree(call("organise", file.toString()));
        Map<String, Layout.Point> positions = new LinkedHashMap<>();
        for (var en : r.path("positions").properties()) positions.put(en.getKey(), new Layout.Point(en.getValue().path("x").asInt(), en.getValue().path("y").asInt()));
        Map<String, Layout.Frame> frames = new LinkedHashMap<>();
        for (var en : r.path("frames").properties()) { JsonNode f = en.getValue(); frames.put(en.getKey(), new Layout.Frame(f.path("x").asInt(), f.path("y").asInt(), f.path("w").asInt(), f.path("h").asInt())); }
        return new Layout.Result(positions, frames);
    }

    /** A sequence written as text, read by the app: its lifelines and rows, and what is wrong with the text. */
    public static Seq.Parsed readSequence(String text) {
        JsonNode r = om.readTree(call("readSequence", text));
        List<Seq.Error> errors = new ArrayList<>();
        for (JsonNode e : r.path("errors")) errors.add(new Seq.Error(e.path("line").asInt(), e.path("message").asText()));
        return new Seq.Parsed((ObjectNode) r.path("doc"), errors);
    }

    /** A sequence (lifelines and rows) written as text by the app. */
    public static String writeSequence(JsonNode sequence) { return call("writeSequence", sequence.toString()); }

    /** Give {@code after}, read from new text, what the text does not say (row ids, styles, notes, links) from {@code before}. */
    public static void keepFromBefore(JsonNode before, ObjectNode after) {
        JsonNode kept = om.readTree(call("keepFromBefore", before.toString(), after.toString()));
        after.removeAll();
        after.setAll((ObjectNode) kept);
    }

    /** A stored diagram as the tools read it (see `read` in src/server/index.ts), in place. */
    public static void read(ObjectNode file) {
        JsonNode read = om.readTree(call("read", file.toString()));
        file.removeAll();
        file.setAll((ObjectNode) read);
    }

    /** A system as it is stored, a canvas: the file as the tools leave it, and the model stored now (or null). */
    public static ObjectNode storeSystem(JsonNode view, JsonNode previous) {
        return (ObjectNode) om.readTree(call("storeSystem", view.toString(), text(previous)));
    }

    /** The sequence a canvas holds: {participants, rows, uses?, notes?}. */
    public static ObjectNode sequenceOf(JsonNode model) { return (ObjectNode) om.readTree(call("sequenceOf", model.toString())); }
    /** A canvas holding a sequence; what else was on the canvas it replaces (or null) stays. */
    public static ObjectNode sequenceCanvas(JsonNode sequence, JsonNode previous) { return (ObjectNode) om.readTree(call("sequenceCanvas", sequence.toString(), text(previous))); }

    /** The classes and relations a canvas holds: {classes, relations}. */
    public static ObjectNode classesOf(JsonNode model) { return (ObjectNode) om.readTree(call("classesOf", model.toString())); }
    /** A canvas holding classes and relations; a class that keeps its name keeps its shape on the canvas it replaces (or null). */
    public static ObjectNode classCanvas(JsonNode classes, JsonNode previous) { return (ObjectNode) om.readTree(call("classCanvas", classes.toString(), text(previous))); }

    /**
     * One of the app's drawing tools on a free-form canvas (src/server/canvasTools.ts): draw, change, erase, read or kit.
     * {@code model} is the stored model (null for a new diagram), {@code request} what the assistant asked for.
     * What the app's code refuses comes back as an IllegalArgumentException, in the app's words.
     */
    public static DrawingResult canvas(String tool, JsonNode model, JsonNode request) {
        JsonNode result = om.readTree(call("canvas", tool, text(model), request.toString()));
        return new DrawingResult((ObjectNode) result.path("model"), (ObjectNode) result.path("answer"));
    }
    /** What a drawing tool leaves: the model to store, and its answer to the assistant. */
    public record DrawingResult(ObjectNode model, ObjectNode answer) {}

    private static String text(JsonNode node) { return node == null || node.isMissingNode() ? "null" : node.toString(); }

    /** Load the script now, so that the first call does not wait for it. */
    public static void warmUp() { app(); }

    private static double orInfinite(JsonNode n) { return n.isNumber() ? n.asDouble() : Double.POSITIVE_INFINITY; }
    private static Map<String, Double> numbers(JsonNode o) {
        Map<String, Double> out = new LinkedHashMap<>();
        for (var en : o.properties()) out.put(en.getKey(), en.getValue().asDouble());
        return out;
    }

    private static synchronized String call(String function, String... json) {
        try { return app().invokeMember(function, (Object[]) json).asString(); }
        // what the app's code refuses (a malformed diagram, say) is the caller's to hear about, in the app's words
        catch (org.graalvm.polyglot.PolyglotException e) { if (e.isGuestException()) throw new IllegalArgumentException(e.getMessage(), e); throw e; }
    }

    private static synchronized Value app() {
        if (app != null) return app;
        try (InputStream in = AppCode.class.getResourceAsStream(SCRIPT)) {
            if (in == null) throw new IllegalStateException("The app's code is missing from the server (" + SCRIPT + "). Run `bun run build:server` before building the server.");
            String script = new String(in.readAllBytes(), StandardCharsets.UTF_8);
            // the standard JDK runs the script without compiling it to machine code: fast enough here, and not worth a warning in the log
            Context context = Context.newBuilder("js").option("engine.WarnInterpreterOnly", "false").build();
            context.eval(Source.newBuilder("js", script, "cistem.js").build());
            app = context.getBindings("js").getMember("cistem");
            return app;
        } catch (java.io.IOException e) {
            throw new IllegalStateException("The app's code could not be read", e);
        }
    }
}
