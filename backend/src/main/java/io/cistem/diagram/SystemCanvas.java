package io.cistem.diagram;

import io.cistem.engine.Migrate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * A system diagram is stored as a canvas (src/kinds/system in the app): a component is a shape of its type's
 * kind, an environment a shape of the kind "environment", a connection a line of the kind "call" and a link
 * between environments a line of the kind "link".
 *
 * The engine, the layout and every system tool work on the model they always have: {nodes, edges, containers,
 * links} with positions and frames in the layout. So a stored canvas is read as that model (toView), and what
 * the tools leave is stored as a canvas again (toCanvas). The app does the same in src/kinds/system/convert.ts.
 */
public final class SystemCanvas {

    private static final JsonNodeFactory F = JsonNodeFactory.instance;
    /** The canvas format the app writes (FORMAT_VERSION in src/core/model.ts). */
    private static final int FORMAT = 4;
    /** Plain shapes that may sit on a system canvas without being part of the system. */
    private static final Set<String> PLAIN = Set.of("rectangle", "rounded-box", "ellipse", "diamond", "hexagon", "cylinder", "document", "block-arrow", "frame", "sticky", "text", "image", "arrow");
    /** What of a component is the shape itself; everything else it holds is a property. */
    private static final Set<String> OF_THE_SHAPE = Set.of("id", "kind", "name", "container", "notes", "logo", "border", "color", "width");

    private SystemCanvas() {}

    public static boolean isCanvas(JsonNode model) { return model.path("shapes").isArray(); }
    private static String definition(JsonNode shape) { return shape.path("definition").asText(); }
    private static boolean isLine(JsonNode shape) { return shape.has("bends"); }
    private static boolean present(JsonNode v) { return !v.isMissingNode() && !v.isNull(); }
    private static void copy(ObjectNode to, String field, JsonNode value) { if (present(value)) to.set(field, value); }

    /** What a shape on a system canvas is: a component, an environment, a call, a link, or nothing to do with the system. */
    private static String roleOf(JsonNode shape) {
        String def = definition(shape);
        if (isLine(shape)) return def.equals("call") ? "edge" : def.equals("link") ? "link" : "other";
        if (def.equals("environment")) return "container";
        return PLAIN.contains(def) ? "other" : "node";
    }

    /**
     * The environment a shape is in: the nearest thing round it that is one. A plain frame round it is not, so a
     * component in a frame in an environment is in that environment.
     */
    private static String environmentOf(Map<String, JsonNode> byId, JsonNode shape) {
        JsonNode up = present(shape.path("parent")) ? byId.get(shape.path("parent").asText()) : null;
        for (int n = 0; up != null && n < 64; n++) {
            if (roleOf(up).equals("container")) return up.path("id").asText();
            up = present(up.path("parent")) ? byId.get(up.path("parent").asText()) : null;
        }
        return null;
    }
    private static Map<String, JsonNode> byId(JsonNode shapes) {
        Map<String, JsonNode> out = new java.util.HashMap<>();
        for (JsonNode s : shapes) out.put(s.path("id").asText(), s);
        return out;
    }

    /** Read a stored canvas as the model the tools work on, in place: `file` comes out as it was before canvases. */
    public static void toView(ObjectNode file) {
        JsonNode canvas = file.path("model");
        Map<String, JsonNode> byId = byId(canvas.path("shapes"));
        ObjectNode model = F.objectNode(), layout = F.objectNode();
        ArrayNode nodes = model.putArray("nodes"), edges = model.putArray("edges"), containers = model.putArray("containers"), links = model.putArray("links");
        ObjectNode positions = layout.putObject("positions"), frames = layout.putObject("frames"), detail = F.objectNode();
        for (JsonNode s : canvas.path("shapes")) {
            JsonNode p = s.path("properties"), style = s.path("style");
            String id = s.path("id").asText();
            switch (roleOf(s)) {
                case "node" -> {
                    ObjectNode n = nodes.addObject();
                    n.put("id", id).put("kind", definition(s));
                    copy(n, "name", s.path("label")); copy(n, "notes", s.path("notes")); copy(n, "logo", s.path("logo"));
                    String around = environmentOf(byId, s);
                    if (around != null) n.put("container", around);
                    copy(n, "border", style.path("lineDash")); copy(n, "color", style.path("fillColor"));
                    if (s.path("size").path("width").asDouble(0) > 0) n.set("width", s.path("size").get("width"));
                    for (Map.Entry<String, JsonNode> e : p.properties()) {
                        if (e.getKey().equals("detail")) detail.set(id, e.getValue()); else n.set(e.getKey(), e.getValue());
                    }
                    positions.putObject(id).set("x", s.path("location").path("x"));
                    ((ObjectNode) positions.get(id)).set("y", s.path("location").path("y"));
                }
                case "container" -> {
                    ObjectNode c = containers.addObject();
                    c.put("id", id);
                    copy(c, "kind", p.path("kind")); copy(c, "name", s.path("label"));
                    String around = environmentOf(byId, s);
                    if (around != null) c.put("parent", around); else c.putNull("parent");
                    copy(c, "provider", p.path("provider")); copy(c, "owner", p.path("owner")); copy(c, "note", p.path("note")); copy(c, "notes", s.path("notes"));
                    copy(c, "color", style.path("fillColor")); copy(c, "fill", style.path("fillMode")); copy(c, "border", style.path("lineDash"));
                    JsonNode size = s.path("size"), at = s.path("location");
                    // an environment that has not been laid out yet has no size here, and no frame there
                    if (size.path("width").asDouble(0) > 0 || size.path("height").asDouble(0) > 0) {
                        ObjectNode f = frames.putObject(id);
                        f.set("x", at.path("x")); f.set("y", at.path("y")); f.set("w", size.path("width")); f.set("h", size.path("height"));
                    }
                }
                case "edge" -> {
                    if (!present(s.path("start").path("shape")) || !present(s.path("end").path("shape"))) continue;
                    ObjectNode e = edges.addObject();
                    e.put("id", id).put("from", s.path("start").path("shape").asText()).put("to", s.path("end").path("shape").asText());
                    // a call drawn on the canvas has no number until one is set: once per request, as its definition says
                    if (present(p.path("calls"))) e.set("calls", p.path("calls")); else e.put("calls", 1);
                    copy(e, "notes", s.path("notes")); copy(e, "endpoints", p.path("endpoints")); copy(e, "label", s.path("label")); copy(e, "showNotes", p.path("showNotes"));
                    copy(e, "line", style.path("lineDash")); copy(e, "color", style.path("lineColor")); copy(e, "width", style.path("lineWidth"));
                    if ("arrow".equals(style.path("startMarker").asText(""))) e.put("arrows", "both");
                    else if ("none".equals(style.path("endMarker").asText(""))) e.put("arrows", "none");
                }
                case "link" -> {
                    if (!present(s.path("start").path("shape")) || !present(s.path("end").path("shape"))) continue;
                    ObjectNode l = links.addObject();
                    l.put("id", id).put("from", s.path("start").path("shape").asText()).put("to", s.path("end").path("shape").asText());
                    copy(l, "type", p.path("type")); copy(l, "latencyMs", p.path("latencyMs"));
                }
                default -> { }
            }
        }
        if (!detail.isEmpty()) layout.set("detail", detail);
        // sticky notes: their text is in the model and where they are in the layout, as before
        copy(model, "notes", canvas.path("notes"));
        copy(layout, "notes", file.path("layout").path("notes"));
        file.set("model", model);
        file.set("layout", layout);
        file.put("version", Migrate.VERSION);
    }

    /**
     * The file as it is stored: its model a canvas. `view` is the file as the tools leave it; `previous` is the
     * model stored before (a canvas, or nothing), whose shapes that are not part of the system are kept.
     */
    public static ObjectNode toCanvas(ObjectNode view, JsonNode previous) {
        ObjectNode file = view.deepCopy();
        JsonNode old = file.path("model"), layout = file.path("layout");
        boolean had = previous != null && isCanvas(previous);
        ObjectNode canvas = had ? (ObjectNode) previous.deepCopy() : F.objectNode();
        if (!had) canvas.put("id", "canvas-" + UUID.randomUUID().toString().substring(0, 8));
        canvas.put("formatVersion", FORMAT).put("kind", "system");
        // which kinds of shape it uses is written by the app when it saves; what was there may no longer be true
        canvas.remove("kinds");
        if (old.has("notes")) canvas.set("notes", old.get("notes")); else canvas.remove("notes");

        List<JsonNode> otherShapes = new ArrayList<>(), otherLines = new ArrayList<>();
        for (JsonNode s : canvas.path("shapes")) if (roleOf(s).equals("other")) (isLine(s) ? otherLines : otherShapes).add(s);
        ArrayNode shapes = F.arrayNode();
        otherShapes.forEach(shapes::add);

        // an environment is listed before what is inside it: the list is the drawing order
        Set<String> listed = new HashSet<>();
        for (JsonNode c : old.path("containers")) environment(c, old.path("containers"), layout.path("frames"), listed, shapes, 0);
        for (JsonNode n : old.path("nodes")) {
            String id = n.path("id").asText();
            ObjectNode s = shapes.addObject();
            s.put("id", id).put("definition", n.path("kind").asText());
            JsonNode at = layout.path("positions").path(id);
            ObjectNode location = s.putObject("location");
            if (present(at.path("x"))) location.set("x", at.get("x")); else location.put("x", 0);
            if (present(at.path("y"))) location.set("y", at.get("y")); else location.put("y", 0);
            ObjectNode size = s.putObject("size");
            if (present(n.path("width"))) size.set("width", n.get("width")); else size.put("width", 0);
            size.put("height", 0);
            copy(s, "label", n.path("name")); copy(s, "parent", n.path("container")); copy(s, "notes", n.path("notes")); copy(s, "logo", n.path("logo"));
            ObjectNode props = F.objectNode(), style = F.objectNode();
            for (Map.Entry<String, JsonNode> e : n.properties()) if (!OF_THE_SHAPE.contains(e.getKey()) && present(e.getValue())) props.set(e.getKey(), e.getValue());
            copy(props, "detail", layout.path("detail").path(id));
            copy(style, "fillColor", n.path("color")); copy(style, "lineDash", n.path("border"));
            if (!props.isEmpty()) s.set("properties", props);
            if (!style.isEmpty()) s.set("style", style);
        }
        for (JsonNode e : old.path("edges")) {
            ObjectNode s = line(shapes, e, "call");
            copy(s, "label", e.path("label")); copy(s, "notes", e.path("notes"));
            ObjectNode props = F.objectNode(), style = F.objectNode();
            copy(props, "calls", e.path("calls")); copy(props, "endpoints", e.path("endpoints")); copy(props, "showNotes", e.path("showNotes"));
            copy(style, "lineDash", e.path("line")); copy(style, "lineColor", e.path("color")); copy(style, "lineWidth", e.path("width"));
            if ("both".equals(e.path("arrows").asText(""))) style.put("startMarker", "arrow");
            else if ("none".equals(e.path("arrows").asText(""))) style.put("endMarker", "none");
            if (!props.isEmpty()) s.set("properties", props);
            if (!style.isEmpty()) s.set("style", style);
        }
        for (JsonNode l : old.path("links")) {
            ObjectNode s = line(shapes, l, "link");
            ObjectNode props = F.objectNode();
            copy(props, "type", l.path("type")); copy(props, "latencyMs", l.path("latencyMs"));
            if (!props.isEmpty()) s.set("properties", props);
        }
        otherLines.forEach(shapes::add);
        if (had) keep(shapes, previous.path("shapes"));
        canvas.set("shapes", shapes);
        file.set("model", canvas);
        // where a sticky note is stays in the layout; where everything else is, is on its shape now
        ObjectNode kept = F.objectNode();
        copy(kept, "notes", layout.path("notes"));
        file.set("layout", kept);
        return file;
    }

    /** The style fields the system itself reads and writes; any other a shape has is the canvas's and is kept. */
    private static final Set<String> OWN_STYLE = Set.of("fillColor", "fillMode", "lineDash", "lineColor", "lineWidth", "startMarker", "endMarker");

    /**
     * What the canvas knew about a shape and the tools do not is kept: its group, the plain frame it is in (while it
     * is still in the same environment), its other styles. And a plain shape that was in, or attached to, a part
     * that is gone is let go of it.
     */
    private static void keep(ArrayNode shapes, JsonNode before) {
        Map<String, JsonNode> was = byId(before), now = byId(shapes);
        for (JsonNode shape : shapes) {
            ObjectNode s = (ObjectNode) shape;
            JsonNode old = was.get(s.path("id").asText());
            if (roleOf(s).equals("other")) {
                if (present(s.path("parent")) && !now.containsKey(s.path("parent").asText())) s.remove("parent");
                for (String end : List.of("start", "end")) {
                    JsonNode to = s.path(end).path("shape");
                    if (!present(to) || now.containsKey(to.asText())) continue;
                    JsonNode gone = was.get(to.asText());
                    s.remove(end);
                    s.set(end + "Location", gone != null && gone.has("location") ? gone.get("location").deepCopy() : F.objectNode().put("x", 0).put("y", 0));
                }
                continue;
            }
            if (old == null) continue;
            copy(s, "groupId", old.path("groupId"));
            JsonNode frame = present(old.path("parent")) ? was.get(old.path("parent").asText()) : null;
            String inNow = present(s.path("parent")) ? s.path("parent").asText() : null;
            if (frame != null && roleOf(frame).equals("other") && now.containsKey(frame.path("id").asText()) && java.util.Objects.equals(environmentOf(was, old), inNow)) s.put("parent", frame.path("id").asText());
            ObjectNode style = s.has("style") ? (ObjectNode) s.get("style") : F.objectNode();
            for (Map.Entry<String, JsonNode> e : old.path("style").properties()) if (!OWN_STYLE.contains(e.getKey())) style.set(e.getKey(), e.getValue());
            if (!style.isEmpty()) s.set("style", style);
            if (!isLine(s) && s.path("size").path("height").asDouble(0) == 0 && old.path("size").path("height").asDouble(0) > 0) ((ObjectNode) s.get("size")).set("height", old.path("size").get("height"));
        }
    }

    private static void environment(JsonNode c, JsonNode all, JsonNode frames, Set<String> listed, ArrayNode shapes, int depth) {
        String id = c.path("id").asText();
        if (!listed.add(id) || depth > 32) return;
        String parent = present(c.path("parent")) ? c.path("parent").asText() : null;
        boolean inside = false;
        if (parent != null) for (JsonNode p : all) if (parent.equals(p.path("id").asText())) { environment(p, all, frames, listed, shapes, depth + 1); inside = true; }
        JsonNode f = frames.path(id);
        ObjectNode s = shapes.addObject();
        s.put("id", id).put("definition", "environment");
        ObjectNode location = s.putObject("location"), size = s.putObject("size");
        if (present(f.path("x"))) location.set("x", f.get("x")); else location.put("x", 0);
        if (present(f.path("y"))) location.set("y", f.get("y")); else location.put("y", 0);
        if (present(f.path("w"))) size.set("width", f.get("w")); else size.put("width", 0);
        if (present(f.path("h"))) size.set("height", f.get("h")); else size.put("height", 0);
        copy(s, "label", c.path("name"));
        if (inside) s.put("parent", parent);
        copy(s, "notes", c.path("notes"));
        ObjectNode props = F.objectNode(), style = F.objectNode();
        copy(props, "kind", c.path("kind")); copy(props, "provider", c.path("provider")); copy(props, "owner", c.path("owner")); copy(props, "note", c.path("note"));
        copy(style, "fillColor", c.path("color")); copy(style, "fillMode", c.path("fill")); copy(style, "lineDash", c.path("border"));
        if (!props.isEmpty()) s.set("properties", props);
        if (!style.isEmpty()) s.set("style", style);
    }

    private static ObjectNode line(ArrayNode shapes, JsonNode from, String definition) {
        ObjectNode s = shapes.addObject();
        s.put("id", from.path("id").asText()).put("definition", definition);
        s.putObject("location").put("x", 0).put("y", 0);
        s.putObject("size").put("width", 0).put("height", 0);
        s.putObject("start").put("shape", from.path("from").asText());
        s.putObject("end").put("shape", from.path("to").asText());
        s.putArray("bends");
        return s;
    }
}
