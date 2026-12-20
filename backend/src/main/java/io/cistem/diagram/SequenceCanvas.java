package io.cistem.diagram;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * A sequence diagram's model is a canvas (src/kinds/sequence in the app). Its lifelines are shapes of the kind
 * "participant". Its steps are messages (lines between two participants), notes and blocks, in the order of the
 * list. A block holds its steps: they have it as their parent, and each "else" is a "branch" inside the block
 * that holds what follows it. A block has no closing row: it ends where its contents do.
 *
 * The text format and the tools speak in participants and rows, so this turns one into the other, both ways.
 * The app does the same in src/kinds/sequence/convert.ts.
 */
public final class SequenceCanvas {

    private static final JsonNodeFactory F = JsonNodeFactory.instance;
    /** The canvas format the app writes (FORMAT_VERSION in src/core/model.ts). */
    private static final int FORMAT = 4;
    private static final Set<String> OF_THE_SEQUENCE = Set.of("participant", "message", "row-note", "block", "branch");

    private SequenceCanvas() {}

    public static boolean isCanvas(JsonNode model) { return model.path("shapes").isArray(); }
    private static String definition(JsonNode shape) { return shape.path("definition").asText(); }
    private static boolean isLine(JsonNode shape) { return shape.has("bends"); }

    /** The sequence a canvas holds, as the text format reads and writes it: {participants, rows, uses?, notes?}. */
    public static ObjectNode rowsOf(JsonNode model) {
        ObjectNode out = F.objectNode();
        ArrayNode participants = out.putArray("participants"), rows = out.putArray("rows");
        Map<String, JsonNode> byId = new HashMap<>();
        for (JsonNode s : model.path("shapes")) byId.put(s.path("id").asText(), s);
        Deque<String> open = new ArrayDeque<>();   // the blocks the last row was inside, innermost first
        for (JsonNode s : model.path("shapes")) {
            String def = definition(s);
            JsonNode p = s.path("properties"), style = s.path("style");
            if (def.equals("participant")) {
                ObjectNode o = participants.addObject();
                o.put("id", s.path("id").asText()).put("name", s.path("label").asText(""));
                copy(o, "type", p.path("type")); copy(o, "ref", p.path("ref")); copy(o, "notes", s.path("notes"));
                copy(o, "color", style.path("fillColor")); copy(o, "border", style.path("lineDash")); copy(o, "logo", s.path("logo"));
                if (s.path("size").path("width").asDouble(0) > 0) o.set("width", s.path("size").get("width"));
                continue;
            }
            if (!OF_THE_SEQUENCE.contains(def)) continue;
            // end the blocks this row is no longer inside
            List<String> inside = blocksOf(s, byId);
            while (!open.isEmpty() && (open.size() > inside.size() || !open.peek().equals(inside.get(open.size() - 1))))
                rows.addObject().put("t", "close").put("id", open.pop() + ".end");
            ObjectNode r = rows.addObject();
            String id = s.path("id").asText();
            switch (def) {
                case "message" -> {
                    r.put("t", "msg").put("id", id).put("from", s.path("start").path("shape").asText()).put("to", s.path("end").path("shape").asText())
                            .put("label", s.path("label").asText("")).put("style", p.path("kind").asText("sync"));
                    copy(r, "color", style.path("lineColor")); copy(r, "bold", style.path("bold"));
                }
                case "row-note" -> {
                    r.put("t", "note").put("id", id);
                    r.set("over", p.path("over").isArray() ? p.get("over") : F.arrayNode());
                    r.put("text", p.path("text").asText(""));
                    copy(r, "pos", p.path("pos"));
                }
                case "block" -> {
                    r.put("t", "open").put("id", id).put("kind", p.path("kind").asText("alt")).put("guard", p.path("guard").asText(""));
                    copy(r, "color", style.path("lineColor"));
                    open.push(id);
                }
                default -> r.put("t", "else").put("id", id).put("guard", p.path("guard").asText(""));
            }
        }
        while (!open.isEmpty()) rows.addObject().put("t", "close").put("id", open.pop() + ".end");
        if (model.has("uses")) out.set("uses", model.get("uses"));
        if (model.has("notes")) out.set("notes", model.get("notes"));
        return out;
    }

    /** The blocks a shape is inside, outermost first. A branch is part of its block. */
    private static List<String> blocksOf(JsonNode shape, Map<String, JsonNode> byId) {
        List<String> out = new ArrayList<>();
        JsonNode p = byId.get(shape.path("parent").asText(""));
        for (int guard = 0; p != null && guard < 64; guard++) {
            if (definition(p).equals("block")) out.add(0, p.path("id").asText());
            p = byId.get(p.path("parent").asText(""));
        }
        return out;
    }

    private static void copy(ObjectNode to, String field, JsonNode value) {
        if (!value.isMissingNode() && !value.isNull()) to.set(field, value);
    }

    /**
     * A canvas holding the sequence `seq` ({participants, rows, uses?}). Given the canvas it replaces, everything
     * on it that is not part of the sequence (a sticky note, text, a frame) stays.
     */
    public static ObjectNode build(JsonNode seq, JsonNode previous) {
        boolean had = previous != null && isCanvas(previous);
        ObjectNode model = had ? (ObjectNode) previous.deepCopy() : F.objectNode();
        if (!had) model.put("id", "canvas-" + UUID.randomUUID().toString().substring(0, 8));
        model.put("formatVersion", FORMAT).put("kind", "sequence");
        // which kinds of shape it uses is written by the app when it saves; what was there may no longer be true
        model.remove("kinds");
        if (seq.has("uses")) model.set("uses", seq.get("uses")); else model.remove("uses");
        if (seq.has("notes")) model.set("notes", seq.get("notes"));

        List<JsonNode> otherShapes = new ArrayList<>(), otherLines = new ArrayList<>();
        Set<String> taken = new HashSet<>();
        for (JsonNode s : model.path("shapes")) {
            if (OF_THE_SEQUENCE.contains(definition(s))) continue;
            taken.add(s.path("id").asText());
            (isLine(s) ? otherLines : otherShapes).add(s);
        }
        ArrayNode shapes = F.arrayNode();
        otherShapes.forEach(shapes::add);
        for (JsonNode p : seq.path("participants")) {
            ObjectNode s = shape(shapes, p.path("id").asText(), "participant", taken);
            ((ObjectNode) s.get("size")).put("width", p.path("width").asDouble(0));
            s.put("label", p.path("name").asText(p.path("id").asText()));
            copy(s, "notes", p.path("notes")); copy(s, "logo", p.path("logo"));
            ObjectNode props = F.objectNode(), style = F.objectNode();
            copy(props, "type", p.path("type")); copy(props, "ref", p.path("ref"));
            copy(style, "fillColor", p.path("color")); copy(style, "lineDash", p.path("border"));
            if (!props.isEmpty()) s.set("properties", props);
            if (!style.isEmpty()) s.set("style", style);
        }
        // what a row is inside: a block, and after an else, the branch within it
        Deque<String[]> open = new ArrayDeque<>();
        for (JsonNode r : seq.path("rows")) {
            String t = r.path("t").asText(), id = r.path("id").asText();
            String parent = open.isEmpty() ? null : open.peek()[1] != null ? open.peek()[1] : open.peek()[0];
            switch (t) {
                case "msg" -> {
                    ObjectNode s = shape(shapes, id, "message", taken);
                    s.putObject("start").put("shape", r.path("from").asText());
                    s.putObject("end").put("shape", r.path("to").asText());
                    s.putArray("bends");
                    if (!r.path("label").asText("").isEmpty()) s.put("label", r.path("label").asText());
                    if (parent != null) s.put("parent", parent);
                    s.putObject("properties").put("kind", r.path("style").asText("sync"));
                    ObjectNode style = F.objectNode();
                    copy(style, "lineColor", r.path("color")); copy(style, "bold", r.path("bold"));
                    if (!style.isEmpty()) s.set("style", style);
                }
                case "note" -> {
                    ObjectNode s = shape(shapes, id, "row-note", taken);
                    if (parent != null) s.put("parent", parent);
                    ObjectNode props = s.putObject("properties");
                    props.put("text", r.path("text").asText(""));
                    props.set("over", r.path("over").isArray() ? r.get("over") : F.arrayNode());
                    copy(props, "pos", r.path("pos"));
                }
                case "open" -> {
                    ObjectNode s = shape(shapes, id, "block", taken);
                    if (parent != null) s.put("parent", parent);
                    s.putObject("properties").put("kind", r.path("kind").asText("alt")).put("guard", r.path("guard").asText(""));
                    if (!r.path("color").isMissingNode() && !r.path("color").isNull()) s.putObject("style").set("lineColor", r.get("color"));
                    open.push(new String[] { s.path("id").asText(), null });
                }
                case "else" -> {
                    if (open.isEmpty()) continue;
                    ObjectNode s = shape(shapes, id, "branch", taken);
                    s.put("parent", open.peek()[0]);
                    s.putObject("properties").put("guard", r.path("guard").asText(""));
                    open.peek()[1] = s.path("id").asText();
                }
                default -> { if (!open.isEmpty()) open.pop(); }
            }
        }
        otherLines.forEach(shapes::add);
        if (previous != null && isCanvas(previous)) keep(shapes, previous.path("shapes"));
        model.set("shapes", shapes);
        return model;
    }

    /** The style fields the sequence itself reads and writes; any other a shape has is the canvas's and is kept. */
    private static final Set<String> OWN_STYLE = Set.of("fillColor", "lineDash", "lineColor", "bold");

    /**
     * What the canvas knew about a shape and the sequence does not is kept (its group, its other styles), and a
     * plain line that was attached to a part that is gone is let go of it.
     */
    private static void keep(ArrayNode shapes, JsonNode before) {
        Map<String, JsonNode> was = new HashMap<>(), now = new HashMap<>();
        for (JsonNode s : before) was.put(s.path("id").asText(), s);
        for (JsonNode s : shapes) now.put(s.path("id").asText(), s);
        for (JsonNode shape : shapes) {
            ObjectNode s = (ObjectNode) shape;
            JsonNode old = was.get(s.path("id").asText());
            if (!OF_THE_SEQUENCE.contains(definition(s))) {
                for (String end : List.of("start", "end")) {
                    JsonNode to = s.path(end).path("shape");
                    if (to.isMissingNode() || to.isNull() || now.containsKey(to.asText())) continue;
                    s.remove(end);
                    s.putObject(end + "Location").put("x", 0).put("y", 0);
                }
                continue;
            }
            if (old == null || !OF_THE_SEQUENCE.contains(definition(old))) continue;
            copy(s, "groupId", old.path("groupId"));
            ObjectNode style = s.has("style") ? (ObjectNode) s.get("style") : F.objectNode();
            for (Map.Entry<String, JsonNode> e : old.path("style").properties()) if (!OWN_STYLE.contains(e.getKey())) style.set(e.getKey(), e.getValue());
            if (!style.isEmpty()) s.set("style", style);
        }
    }

    /** A new shape with nowhere to be: a sequence stores order, and where things are drawn is worked out from it. */
    private static ObjectNode shape(ArrayNode shapes, String id, String definition, Set<String> taken) {
        // a row and a lifeline may have been given the same id; on a canvas every shape's id is its own
        String unique = id;
        for (int i = 2; taken.contains(unique); i++) unique = id + "-" + i;
        taken.add(unique);
        ObjectNode s = shapes.addObject();
        s.put("id", unique).put("definition", definition);
        s.putObject("location").put("x", 0).put("y", 0);
        s.putObject("size").put("width", 0).put("height", 0);
        return s;
    }

    /** A sequence as it was saved before it was a canvas ({participants, rows}), made a canvas in memory. */
    public static void upgrade(ObjectNode file) {
        JsonNode old = file.path("model");
        if (isCanvas(old)) return;
        file.set("model", build(old, null));
        if (!(file.path("layout") instanceof ObjectNode)) file.putObject("layout");
    }
}
