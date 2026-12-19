package io.cistem.diagram;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * A class diagram's model is a canvas: its classes are shapes of the kind "class-box" and its relations are lines
 * of the kind "relation" (src/kinds/class in the app). The tools still speak in classes and relations, so this
 * turns one into the other, both ways. The app does the same in src/kinds/class/convert.ts.
 */
public final class ClassCanvas {

    private static final JsonNodeFactory F = JsonNodeFactory.instance;
    /** The canvas format the app writes (FORMAT_VERSION in src/core/model.ts). */
    private static final int FORMAT = 4;
    private static final String CLASS = "class-box", RELATION = "relation";

    private ClassCanvas() {}

    public static boolean isCanvas(JsonNode model) { return model.path("shapes").isArray(); }

    private static boolean isClass(JsonNode shape) { return CLASS.equals(shape.path("definition").asText()); }
    private static boolean isRelation(JsonNode shape) { return RELATION.equals(shape.path("definition").asText()); }
    /** A line is a shape with bends (ConnectorShape in the app). */
    private static boolean isLine(JsonNode shape) { return shape.has("bends"); }
    /** A class is known by its name, which is its shape's label. */
    private static String nameOf(JsonNode shape) { return shape.path("label").asText(shape.path("id").asText()); }

    /** The classes and relations a canvas holds, as the tools take and return them: {classes: [...], relations: [...]}. */
    public static ObjectNode classesOf(JsonNode model) {
        ObjectNode out = F.objectNode();
        ArrayNode classes = out.putArray("classes"), relations = out.putArray("relations");
        Map<String, String> names = new HashMap<>();
        for (JsonNode s : model.path("shapes")) if (isClass(s)) names.put(s.path("id").asText(), nameOf(s));
        for (JsonNode s : model.path("shapes")) {
            JsonNode p = s.path("properties");
            if (isClass(s)) {
                ObjectNode c = classes.addObject();
                c.put("name", nameOf(s)).put("kind", p.path("kind").asText("class"));
                if (p.has("stereo")) c.set("stereo", p.get("stereo"));
                c.set("fields", p.path("fields").isArray() ? p.get("fields") : F.arrayNode());
                c.set("methods", p.path("methods").isArray() ? p.get("methods") : F.arrayNode());
                if (s.has("notes")) c.set("notes", s.get("notes"));
            } else if (isRelation(s)) {
                String from = names.get(s.path("start").path("shape").asText()), to = names.get(s.path("end").path("shape").asText());
                if (from == null || to == null) continue;
                ObjectNode r = relations.addObject();
                r.put("id", s.path("id").asText()).put("from", from).put("to", to).put("type", p.path("type").asText("assoc"));
                if (s.has("label")) r.set("label", s.get("label"));
                if (s.has("startLabel")) r.set("fromMult", s.get("startLabel"));
                if (s.has("endLabel")) r.set("toMult", s.get("endLabel"));
                if (s.has("notes")) r.set("notes", s.get("notes"));
            }
        }
        return out;
    }

    /**
     * A canvas holding `classes` (a model of {classes, relations}, already checked). Given the canvas it replaces,
     * a class that keeps its name keeps its shape (its place, look and notes), a relation that keeps its id keeps
     * its line, and every other shape on the canvas stays. A new class has no place yet: the app gives it one.
     */
    public static ObjectNode build(JsonNode classes, JsonNode previous) {
        boolean had = previous != null && isCanvas(previous);
        ObjectNode model = had ? (ObjectNode) previous.deepCopy() : F.objectNode();
        if (!had) {
            model.put("id", "canvas-" + UUID.randomUUID().toString().substring(0, 8));
            // relations run at right angles, as a class diagram is read
            model.putObject("style").put("route", "elbow");
        }
        model.put("formatVersion", FORMAT).put("kind", "class");
        // which kinds of shape it uses is written by the app when it saves; what was there may no longer be true
        model.remove("kinds");

        Map<String, JsonNode> oldClass = new HashMap<>(), oldLine = new HashMap<>();
        List<JsonNode> otherShapes = new ArrayList<>(), otherLines = new ArrayList<>();
        Set<String> taken = new HashSet<>();
        for (JsonNode s : model.path("shapes")) {
            taken.add(s.path("id").asText());
            if (isClass(s)) oldClass.put(nameOf(s), s);
            else if (isRelation(s)) oldLine.put(s.path("id").asText(), s);
            else if (isLine(s)) otherLines.add(s);
            else otherShapes.add(s);
        }

        ArrayNode shapes = F.arrayNode();
        otherShapes.forEach(shapes::add);
        Map<String, String> idOf = new HashMap<>();
        for (JsonNode c : classes.path("classes")) {
            String name = c.path("name").asText();
            JsonNode old = oldClass.get(name);
            ObjectNode s;
            if (old != null) s = (ObjectNode) old.deepCopy();
            else {
                String id = name;
                for (int i = 2; taken.contains(id); i++) id = name + i;
                taken.add(id);
                s = F.objectNode();
                s.put("id", id).put("definition", CLASS);
                s.putObject("location").put("x", 0).put("y", 0);
                s.putObject("size").put("width", 0).put("height", 0);
            }
            s.put("label", name);
            ObjectNode p = F.objectNode();
            p.put("kind", c.path("kind").asText("class"));
            if (c.has("stereo")) p.set("stereo", c.get("stereo"));
            p.set("fields", c.path("fields").isArray() ? c.get("fields") : F.arrayNode());
            p.set("methods", c.path("methods").isArray() ? c.get("methods") : F.arrayNode());
            if (old == null || old.path("properties").path("unplaced").asBoolean(false)) p.put("unplaced", true);
            s.set("properties", p);
            if (c.has("notes")) s.set("notes", c.get("notes"));
            idOf.put(name, s.path("id").asText());
            shapes.add(s);
        }
        for (JsonNode r : classes.path("relations")) {
            String from = idOf.get(r.path("from").asText()), to = idOf.get(r.path("to").asText());
            if (from == null || to == null) continue;
            JsonNode old = oldLine.get(r.path("id").asText());
            ObjectNode s;
            if (old != null) s = (ObjectNode) old.deepCopy();
            else {
                s = F.objectNode();
                s.put("id", r.path("id").asText()).put("definition", RELATION);
                s.putObject("location").put("x", 0).put("y", 0);
                s.putObject("size").put("width", 0).put("height", 0);
                s.putArray("bends");
            }
            // an end that still joins the same class keeps where on the class it sits
            if (!from.equals(s.path("start").path("shape").asText())) s.putObject("start").put("shape", from);
            if (!to.equals(s.path("end").path("shape").asText())) s.putObject("end").put("shape", to);
            text(s, "label", r.path("label"));
            text(s, "startLabel", r.path("fromMult"));
            text(s, "endLabel", r.path("toMult"));
            if (r.has("notes")) s.set("notes", r.get("notes"));
            ObjectNode p = s.path("properties").isObject() ? (ObjectNode) s.get("properties") : s.putObject("properties");
            p.put("type", r.path("type").asText("assoc"));
            shapes.add(s);
        }
        otherLines.forEach(shapes::add);
        model.set("shapes", shapes);
        return model;
    }

    private static void text(ObjectNode shape, String field, JsonNode value) {
        if (value.isTextual() && !value.asText().isBlank()) shape.put(field, value.asText()); else shape.remove(field);
    }

    /**
     * A class diagram as it was saved before it was a canvas ({classes, relations} with positions in the layout),
     * made a canvas in memory. The app does the same when it opens such a file.
     */
    public static void upgrade(ObjectNode file) {
        JsonNode old = file.path("model");
        if (isCanvas(old)) return;
        ObjectNode model = build(old, null);
        JsonNode positions = file.path("layout").path("positions");
        for (JsonNode s : model.path("shapes")) {
            JsonNode at = positions.path(nameOf(s));
            if (!isClass(s) || !at.isObject()) continue;
            ((ObjectNode) s.get("location")).put("x", at.path("x").asDouble(0)).put("y", at.path("y").asDouble(0));
            ((ObjectNode) s.get("properties")).remove("unplaced");
        }
        // sticky notes on the canvas are kept as they were, beside the shapes
        if (old.has("notes")) model.set("notes", old.get("notes"));
        file.set("model", model);
        if (file.path("layout") instanceof ObjectNode layout) layout.remove("positions"); else file.putObject("layout");
    }
}
