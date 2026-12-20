package io.cistem.diagram;

import io.cistem.engine.AppCode;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import static org.junit.jupiter.api.Assertions.*;

/**
 * A system canvas read as components and written back keeps what only the canvas knows: the app lets a component
 * sit in a plain frame, be grouped with a plain shape and have a plain arrow attached, as any shape can.
 */
class SystemCanvasTest {

    static final ObjectMapper om = new ObjectMapper();
    static final String CANVAS = """
        { "version": 4, "kind": "system", "meta": { "title": "t" }, "layout": {},
          "model": { "formatVersion": 4, "kind": "system", "id": "c", "shapes": [
            { "id": "env", "definition": "environment", "location": { "x": 0, "y": 0 }, "size": { "width": 400, "height": 300 }, "label": "AWS", "properties": { "kind": "cloud" } },
            { "id": "f", "definition": "frame", "location": { "x": 20, "y": 40 }, "size": { "width": 300, "height": 200 }, "label": "Zone", "parent": "env" },
            { "id": "a", "definition": "service", "location": { "x": 40, "y": 80 }, "size": { "width": 0, "height": 96 }, "label": "api", "parent": "f", "groupId": "g1", "style": { "fillColor": "violet", "bold": true } },
            { "id": "b", "definition": "db", "location": { "x": 40, "y": 400 }, "size": { "width": 0, "height": 0 }, "label": "orders" },
            { "id": "t", "definition": "text", "location": { "x": 0, "y": 500 }, "size": { "width": 0, "height": 0 }, "label": "Note", "groupId": "g1" },
            { "id": "e", "definition": "call", "location": { "x": 0, "y": 0 }, "size": { "width": 0, "height": 0 }, "bends": [], "start": { "shape": "a" }, "end": { "shape": "b" }, "properties": { "calls": 1 } },
            { "id": "arrow", "definition": "arrow", "location": { "x": 0, "y": 0 }, "size": { "width": 0, "height": 0 }, "bends": [], "start": { "shape": "t" }, "end": { "shape": "b" } } ] } }
        """;

    static ObjectNode view() throws Exception { ObjectNode file = (ObjectNode) om.readTree(CANVAS); AppCode.read(file); return file; }
    static JsonNode shape(JsonNode file, String id) { for (JsonNode s : file.path("model").path("shapes")) if (s.path("id").asText().equals(id)) return s; return null; }

    @Test
    void aComponentInAPlainFrameIsInTheEnvironmentRoundThatFrame() throws Exception {
        JsonNode nodes = view().path("model").path("nodes");
        assertEquals("env", nodes.get(0).path("container").asText());
        assertFalse(nodes.get(1).has("container"));
    }

    @Test
    void whatOnlyTheCanvasKnowsIsKeptWhenTheToolsWriteBack() throws Exception {
        ObjectNode view = view();
        ((ObjectNode) view.path("model").path("nodes").get(0)).put("name", "checkout");
        ObjectNode stored = AppCode.storeSystem(view, om.readTree(CANVAS).path("model"));
        JsonNode a = shape(stored, "a");
        assertEquals("checkout", a.path("label").asText());
        assertEquals("f", a.path("parent").asText(), "still in its plain frame");
        assertEquals("g1", a.path("groupId").asText(), "still in its group");
        assertTrue(a.path("style").path("bold").asBoolean(), "a style the system does not read");
        assertEquals("violet", a.path("style").path("fillColor").asText());
        assertEquals(96, a.path("size").path("height").asInt());
    }

    @Test
    void aPlainArrowAttachedToAComponentThatIsRemovedIsLetGo() throws Exception {
        ObjectNode view = view();
        ((tools.jackson.databind.node.ArrayNode) view.path("model").path("nodes")).remove(1);
        ((tools.jackson.databind.node.ArrayNode) view.path("model").path("edges")).removeAll();
        ObjectNode stored = AppCode.storeSystem(view, om.readTree(CANVAS).path("model"));
        assertNull(shape(stored, "b"));
        JsonNode arrow = shape(stored, "arrow");
        assertFalse(arrow.has("end"));
        assertEquals(400, arrow.path("endLocation").path("y").asInt());
        assertEquals("t", arrow.path("start").path("shape").asText());
    }
}
