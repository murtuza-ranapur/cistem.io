package io.cistem.engine;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import static org.junit.jupiter.api.Assertions.*;

/**
 * The drawing tools as the server calls them: JSON goes to the app's code and the model to store comes back.
 * What a request means is checked where it is written (features/core/assistant-drawing.feature); this checks the join.
 */
class DrawingToolsTest {

    static final ObjectMapper om = new ObjectMapper();

    static JsonNode request(String json) throws Exception { return om.readTree(json); }

    static AppCode.DrawingResult aCanvasWithOrdersAndBilling() throws Exception {
        return AppCode.canvas("draw", null, request("""
            { "shapes": [ { "id": "orders", "type": "rectangle", "label": "Orders", "x": 100, "y": 50 }, { "id": "billing", "type": "cylinder", "label": "Billing" } ],
              "lines": [ { "id": "pays", "from": "orders", "to": "billing", "label": "charges" } ] }"""));
    }

    @Test
    void aNewCanvasIsDrawnAndIsAFreeFormCanvas() throws Exception {
        AppCode.DrawingResult drawn = aCanvasWithOrdersAndBilling();
        assertEquals("freeform", drawn.model().path("kind").asText());
        assertEquals(3, drawn.model().path("shapes").size());
        assertEquals("orders", drawn.answer().path("shapeIds").get(0).asText());
        assertEquals("pays", drawn.answer().path("lineIds").get(0).asText());
    }

    @Test
    void aStoredCanvasIsReadAsAShortList() throws Exception {
        ObjectNode read = AppCode.canvas("read", aCanvasWithOrdersAndBilling().model(), om.createObjectNode()).answer();
        assertEquals(2, read.path("shapes").size());
        assertEquals("Orders", read.path("shapes").get(0).path("label").asText());
        assertEquals(100, read.path("shapes").get(0).path("x").asInt());
        assertEquals("billing", read.path("lines").get(0).path("to").asText());
    }

    @Test
    void aStoredCanvasIsChangedAndErased() throws Exception {
        ObjectNode stored = aCanvasWithOrdersAndBilling().model();
        ObjectNode changed = AppCode.canvas("change", stored, request("""
            { "shapes": [ { "id": "orders", "label": "Order service", "inside": null } ] }""")).model();
        assertEquals("Order service", changed.path("shapes").get(0).path("label").asText());
        ObjectNode erased = AppCode.canvas("erase", changed, request("""
            { "ids": ["pays", "billing"], "withContents": false }""")).model();
        assertEquals(1, erased.path("shapes").size());
    }

    @Test
    void whatCanBeDrawnIsListed() throws Exception {
        ObjectNode kit = AppCode.canvas("kit", null, om.createObjectNode()).answer();
        assertEquals("rectangle", kit.path("shapes").get(0).path("type").asText());
        assertTrue(kit.path("styles").size() > 5);
    }

    @Test
    void aRequestTheAppRefusesIsSaidInTheAppsWords() {
        IllegalArgumentException refused = assertThrows(IllegalArgumentException.class, () ->
            AppCode.canvas("draw", null, request("""
                { "shapes": [ { "type": "octagon" } ] }""")));
        assertTrue(refused.getMessage().contains("is not a type of shape here"), refused.getMessage());
    }
}
