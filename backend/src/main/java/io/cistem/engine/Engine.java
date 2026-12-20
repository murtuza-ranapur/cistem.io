package io.cistem.engine;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.*;

/**
 * What the load engine gives, as the server's tools read it, and the report they send back.
 * The engine itself is the app's (src/domain/engine.ts), run by {@link AppCode}: nothing is worked out here.
 */
public final class Engine {

    public enum Status { ok, warn, crit }

    /** idle: a consumer's instances beyond the partitions it reads (0 when none). */
    public record NodeResult(double load, double cap, double util, Status status, double lat, double cum, double idle,
                             /* mirror of engine.ts: pull consumer, its lag (msg/s), hours until its backlog expires (-1: unknown), cum is after publish */
                             boolean pull, double lag, double lossAfter, boolean async) {}
    public record Verdict(Status status, String nodeId, double lat, double asyncLat, boolean converged) {}
    public record Results(Map<String, NodeResult> nodes, Map<String, Double> edges, Map<String, Double> crossings, Verdict verdict) {}

    // ---- environments, as the tools that move components between them need them ----

    public static List<String> ancestry(JsonNode model, String containerId) {
        List<String> out = new ArrayList<>();
        Map<String, JsonNode> byId = new HashMap<>();
        for (JsonNode c : model.path("containers")) byId.put(c.path("id").asText(), c);
        String cur = containerId; int guard = 0;
        while (cur != null && !cur.isEmpty() && guard++ < 32) {
            out.add(cur);
            JsonNode c = byId.get(cur);
            cur = c == null || c.path("parent").isNull() || c.path("parent").isMissingNode() ? null : c.path("parent").asText();
        }
        return out;
    }

    public static String containerOf(JsonNode n) {
        JsonNode c = n.path("container");
        return c.isTextual() && !c.asText().isEmpty() ? c.asText() : null;
    }

    private Engine() {}

    /** Non-negative finite number, or 0. Numeric strings count; anything else reads as 0. */
    static double num(JsonNode n, String f) {
        JsonNode v = n.get(f);
        double x;
        if (v == null) return 0;
        if (v.isNumber()) x = v.asDouble();
        else if (v.isString() && !v.asString().isBlank()) { try { x = Double.parseDouble(v.asString().trim()); } catch (NumberFormatException e) { return 0; } }
        else return 0;
        return Double.isFinite(x) && x > 0 ? x : 0;
    }
    /** Human-readable report for an agent: compact, every number rounded sensibly. */
    public static ObjectNode report(JsonNode file, Results r, tools.jackson.databind.ObjectMapper om) {
        ObjectNode out = om.createObjectNode();
        JsonNode model = file.path("model");
        Map<String, String> names = new HashMap<>(), cnames = new HashMap<>(), nodeContainer = new HashMap<>();
        for (JsonNode c : model.path("containers")) cnames.put(c.path("id").asText(), c.path("name").asText());
        for (JsonNode n : model.path("nodes")) { names.put(n.path("id").asText(), n.path("name").asText()); if (containerOf(n) != null) nodeContainer.put(n.path("id").asText(), cnames.getOrDefault(containerOf(n), containerOf(n))); }
        double total = 0; for (JsonNode n : model.path("nodes")) if (Types.isSource(n)) total += n.has("rps") ? num(n, "rps") : num(model, "targetRps");
        out.put("totalRps", total);
        boolean behind = r.verdict().nodeId() != null && r.nodes().get(r.verdict().nodeId()).lag() > 0;
        out.put("verdict", behind ? "falls behind" : switch (r.verdict().status()) { case ok -> "handles it"; case warn -> "near limit"; case crit -> "breaks"; });
        if (r.verdict().nodeId() != null) { out.put("bottleneck", names.get(r.verdict().nodeId())); out.put("bottleneckId", r.verdict().nodeId()); }
        out.put("p50PathLatencyMs", Math.round(r.verdict().lat()));
        if (r.verdict().asyncLat() > 0) out.put("asyncPathLatencyMs", Math.round(r.verdict().asyncLat()));   // after a publish, plus any lag
        out.put("converged", r.verdict().converged());
        var arr = out.putArray("components");
        for (var en : r.nodes().entrySet()) {
            NodeResult nr = en.getValue();
            ObjectNode c = arr.addObject();
            c.put("id", en.getKey()); c.put("name", names.get(en.getKey()));
            if (nodeContainer.containsKey(en.getKey())) c.put("in", nodeContainer.get(en.getKey()));
            c.put("loadRps", Math.round(nr.load()));
            if (!Double.isInfinite(nr.cap())) { c.put("capacityRps", Math.round(nr.cap())); c.put("utilisationPct", Double.isInfinite(nr.util()) ? 9999 : Math.round(nr.util() * 100)); c.put("headroomRps", Math.round(Math.max(0, nr.cap() - nr.load()))); }
            c.put("status", nr.status().name());
            c.put("effectiveLatencyMs", Math.round(nr.lat() * 10) / 10.0);
            if (nr.idle() > 0) c.put("idleInstances", Math.round(nr.idle()));
            if (nr.pull()) c.put("pullsFromTopics", true);
            if (nr.lag() > 0) c.put("lagGrowsMsgPerSec", Math.round(nr.lag()));
            if (nr.lossAfter() >= 0) c.put("backlogExpiresAfterHours", Math.round(nr.lossAfter() * 10) / 10.0);
        }
        var cross = out.putArray("boundaryCrossings");
        for (JsonNode e : model.path("edges")) {
            Double ms = r.crossings().get(e.path("id").asText());
            if (ms == null || ms == 0) continue;
            ObjectNode x = cross.addObject();
            x.put("edgeId", e.path("id").asText());
            x.put("from", names.get(e.path("from").asText())); x.put("to", names.get(e.path("to").asText()));
            x.put("addedLatencyMs", ms);
            x.put("callsPerSec", Math.round(r.edges().getOrDefault(e.path("id").asText(), 0.0)));
        }
        return out;
    }
}
