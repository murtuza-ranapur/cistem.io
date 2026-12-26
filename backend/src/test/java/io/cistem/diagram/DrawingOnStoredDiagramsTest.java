package io.cistem.diagram;

import io.cistem.auth.User;
import io.cistem.auth.UserRepository;
import io.cistem.engine.AppCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * The drawing tools on diagrams as the server stores them: a diagram of any kind is edited as the canvas it is
 * stored as, and what its own tools read is still there afterwards.
 * Runs against the DATABASE_URL in the environment (CI and local dev both provide one).
 */
@SpringBootTest
@TestPropertySource(properties = { "cistem.api-key=test-key", "GITHUB_CLIENT_ID=x", "GITHUB_CLIENT_SECRET=y" })
class DrawingOnStoredDiagramsTest {

    static final ObjectMapper om = new ObjectMapper();

    static final String SYSTEM = """
        { "version": 4, "kind": "system", "meta": { "title": "Shop", "created": "2026-01-01T00:00:00Z", "updated": "2026-01-01T00:00:00Z" },
          "model": { "nodes": [ { "id": "n1", "kind": "service", "name": "api" }, { "id": "n2", "kind": "db", "name": "orders" } ],
                     "edges": [ { "id": "e1", "from": "n1", "to": "n2" } ], "containers": [], "links": [] },
          "layout": { "positions": { "n1": { "x": 0, "y": 0 }, "n2": { "x": 320, "y": 0 } }, "frames": {} } }""";

    static final String A_FRAME_AND_TEXT = """
        { "shapes": [ { "id": "zone", "type": "frame", "label": "Zone", "x": -400, "y": -400 }, { "id": "why", "type": "text", "label": "Why it is so" } ] }""";

    @Autowired DiagramService service;
    @Autowired UserRepository users;

    UUID owner;

    @BeforeEach
    void user() {
        User alice = users.upsert("github", "2001", "alice-draws", "Alice", null);
        owner = alice.id();
    }

    /** Runs a drawing tool on a stored diagram, as CanvasTools does. */
    void draw(UUID diagram, String tool, String request) {
        service.editCanvas(owner, diagram, file -> file.set("model", AppCode.canvas(tool, file.path("model"), om.readTree(request)).model()));
    }

    static JsonNode shape(JsonNode canvasFile, String id) {
        for (JsonNode s : canvasFile.path("model").path("shapes")) if (s.path("id").asText().equals(id)) return s;
        return null;
    }

    @Test
    void aFreeFormDiagramIsCreatedDrawnOnAndReadBack() throws Exception {
        ObjectNode file = DiagramFiles.create(om, "freeform", "Sketch");
        file.set("model", AppCode.canvas("draw", null, om.readTree(A_FRAME_AND_TEXT)).model());
        UUID id = service.create(owner, null, file).id();

        draw(id, "draw", """
            { "shapes": [ { "id": "orders", "type": "rectangle", "label": "Orders", "inside": "zone" } ], "lines": [ { "from": "orders", "to": "why" } ] }""");

        ObjectNode stored = service.readCanvas(owner, id);
        assertEquals("freeform", stored.path("kind").asText());
        assertEquals(4, stored.path("model").path("shapes").size());
        assertEquals("zone", shape(stored, "orders").path("parent").asText());
    }

    @Test
    void aSystemDiagramTakesAFrameAndTextAndKeepsItsComponents() throws Exception {
        UUID id = service.create(owner, null, om.readTree(SYSTEM)).id();

        draw(id, "draw", A_FRAME_AND_TEXT);

        ObjectNode canvas = service.readCanvas(owner, id);
        assertEquals("Zone", shape(canvas, "zone").path("label").asText());
        // what the system's own tools read is as it was
        ObjectNode asItsToolsReadIt = service.read(owner, id, "system");
        assertEquals(2, asItsToolsReadIt.path("model").path("nodes").size());
        assertEquals("n2", asItsToolsReadIt.path("model").path("edges").get(0).path("to").asText());
    }

    @Test
    void aComponentIsStyledAndRemovedWithItsConnection() throws Exception {
        UUID id = service.create(owner, null, om.readTree(SYSTEM)).id();

        draw(id, "change", """
            { "shapes": [ { "id": "n1", "style": { "fillColor": "blue" } } ] }""");
        assertEquals("blue", shape(service.readCanvas(owner, id), "n1").path("style").path("fillColor").asText());

        draw(id, "erase", """
            { "ids": ["n2"] }""");
        ObjectNode asItsToolsReadIt = service.read(owner, id, "system");
        assertEquals(1, asItsToolsReadIt.path("model").path("nodes").size());
        assertEquals(0, asItsToolsReadIt.path("model").path("edges").size());
    }

    @Test
    void theSystemsOwnToolsStillWorkAfterItWasDrawnOn() throws Exception {
        UUID id = service.create(owner, null, om.readTree(SYSTEM)).id();
        draw(id, "draw", A_FRAME_AND_TEXT);

        service.edit(owner, id, "system", file -> ((ObjectNode) file.path("model").path("nodes").get(0)).put("name", "checkout"));

        ObjectNode canvas = service.readCanvas(owner, id);
        assertEquals("checkout", shape(canvas, "n1").path("label").asText());
        assertNotNull(shape(canvas, "zone"), "the frame drawn on it is still there");
    }
}
