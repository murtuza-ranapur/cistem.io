package io.cistem.engine;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * The app's engine, run inside the server ({@link AppCode}), gives what the Java engine gives on every fixture the
 * Java engine is pinned by. While both are here, each checks the other.
 */
class AppCodeTest {

    @ParameterizedTest
    @ValueSource(strings = { "/parity.json", "/parity-absurd.json", "/parity-async.json", "/parity-loop.json", "/parity-partitions.json", "/parity-types.json", "/parity-unreached.json" })
    void theAppsEngineGivesWhatTheJavaEngineGives(String fixture) throws Exception {
        JsonNode file = ParityTest.fixture(fixture).path("file");
        // as the server reads a stored file before the Java engine sees it; the app's code does the same to what it is given
        ObjectNode read = (ObjectNode) file.deepCopy();
        Migrate.toCurrent(read);
        Engine.Results java = Engine.compute(read.path("model")), app = AppCode.compute(file);

        assertEquals(java.nodes().keySet(), app.nodes().keySet(), "components");
        for (var en : java.nodes().entrySet()) {
            Engine.NodeResult j = en.getValue(), a = app.nodes().get(en.getKey());
            String at = fixture + " " + en.getKey() + " ";
            same(j.load(), a.load(), at + "load"); same(j.cap(), a.cap(), at + "cap"); same(j.util(), a.util(), at + "util");
            assertEquals(j.status(), a.status(), at + "status");
            same(j.lat(), a.lat(), at + "lat"); same(j.cum(), a.cum(), at + "cum"); same(j.idle(), a.idle(), at + "idle");
            assertEquals(j.pull(), a.pull(), at + "pull"); same(j.lag(), a.lag(), at + "lag");
            same(j.lossAfter(), a.lossAfter(), at + "lossAfter"); assertEquals(j.async(), a.async(), at + "async");
        }
        same(java.edges(), app.edges(), fixture + " calls");
        same(java.crossings(), app.crossings(), fixture + " crossings");
        assertEquals(java.verdict().status(), app.verdict().status(), "verdict");
        assertEquals(java.verdict().nodeId(), app.verdict().nodeId(), "bottleneck");
        same(java.verdict().lat(), app.verdict().lat(), "path latency"); same(java.verdict().asyncLat(), app.verdict().asyncLat(), "async latency");
        assertEquals(java.verdict().converged(), app.verdict().converged(), "converged");
    }

    @ParameterizedTest
    @ValueSource(strings = { "/parity.json", "/parity-absurd.json", "/parity-async.json", "/parity-loop.json", "/parity-partitions.json", "/parity-types.json", "/parity-unreached.json" })
    void theAppsLayoutGivesWhatTheJavaLayoutGives(String fixture) throws Exception {
        JsonNode file = ParityTest.fixture(fixture).path("file");
        ObjectNode read = (ObjectNode) file.deepCopy();
        Migrate.toCurrent(read);
        Layout.Result java = Layout.layered(read.path("model"), read.path("layout").path("detail")), app = AppCode.organise(file);
        assertFalse(java.positions().isEmpty(), fixture + " has components");
        assertEquals(java.positions(), app.positions(), fixture + " places");
        assertEquals(java.frames(), app.frames(), fixture + " frames");
    }

    static void same(double java, double app, String what) {
        if (Double.isInfinite(java) || Double.isInfinite(app)) assertEquals(java, app, what); else assertEquals(java, app, 1e-6, what);
    }
    static void same(Map<String, Double> java, Map<String, Double> app, String what) {
        assertEquals(java.keySet(), app.keySet(), what);
        for (var en : java.entrySet()) same(en.getValue(), app.get(en.getKey()), what + " " + en.getKey());
    }
}
