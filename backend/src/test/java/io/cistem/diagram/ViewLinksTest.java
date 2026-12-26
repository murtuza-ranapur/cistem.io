package io.cistem.diagram;

import io.cistem.auth.User;
import io.cistem.auth.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * View links: anyone holding one sees the diagram, read-only and without signing in, until it ends.
 * Runs against the DATABASE_URL in the environment (CI and local dev both provide one).
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = { "cistem.api-key=test-key", "GITHUB_CLIENT_ID=x", "GITHUB_CLIENT_SECRET=y" })
class ViewLinksTest {

    static final ObjectMapper om = new ObjectMapper();
    static final String SKETCH = """
        { "version": 4, "kind": "freeform", "meta": { "title": "Sketch", "created": "2026-01-01T00:00:00Z", "updated": "2026-01-01T00:00:00Z" },
          "model": { "id": "c", "formatVersion": 4, "kind": "freeform", "shapes": [] }, "layout": {} }""";

    @Autowired MockMvc mvc;
    @Autowired ViewLinks links;
    @Autowired DiagramService diagrams;
    @Autowired UserRepository users;
    @Autowired JdbcClient jdbc;

    UUID alice, bob, sketch;

    @BeforeEach
    void aDiagramOfAlices() throws Exception {
        User a = users.upsert("github", "3001", "alice-views", "Alice", null);
        User b = users.upsert("github", "3002", "bob-views", "Bob", null);
        alice = a.id();
        bob = b.id();
        sketch = diagrams.create(alice, null, om.readTree(SKETCH)).id();
    }

    @Test
    void theLinkShowsTheDiagramToAnyoneWithoutSigningIn() throws Exception {
        ViewLinks.Link link = links.create(alice, sketch);

        mvc.perform(get("/api/share/view/" + link.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Sketch"))
                .andExpect(jsonPath("$.document.kind").value("freeform"))
                .andExpect(jsonPath("$.shareToken").doesNotExist());
    }

    @Test
    void itEndsAfterFifteenMinutes() {
        ViewLinks.Link link = links.create(alice, sketch);
        Duration lifetime = Duration.between(Instant.now(), link.expiresAt());
        assertTrue(lifetime.compareTo(Duration.ofMinutes(14)) > 0 && lifetime.compareTo(Duration.ofMinutes(15)) <= 0, "it lasts " + lifetime);
    }

    @Test
    void aLinkThatHasEndedShowsNothing() throws Exception {
        ViewLinks.Link link = links.create(alice, sketch);
        jdbc.sql("update view_links set expires_at = now() - interval '1 second' where token = :t").param("t", link.token()).update();

        mvc.perform(get("/api/share/view/" + link.token())).andExpect(status().isNotFound());
        assertTrue(links.diagramFor(link.token()).isEmpty());
    }

    @Test
    void aTokenThatWasNeverGivenShowsNothing() throws Exception {
        mvc.perform(get("/api/share/view/not-a-token")).andExpect(status().isNotFound());
    }

    @Test
    void aLinkIsOnlyMadeForYourOwnDiagram() {
        assertThrows(NotFound.class, () -> links.create(bob, sketch));
    }

    @Test
    void itShowsTheDiagramAsItIsWhenOpened() throws Exception {
        ViewLinks.Link link = links.create(alice, sketch);
        diagrams.edit(alice, sketch, null, file -> ((tools.jackson.databind.node.ObjectNode) file.path("meta")).put("title", "Sketch, later"));

        mvc.perform(get("/api/share/view/" + link.token())).andExpect(jsonPath("$.title").value("Sketch, later"));
    }

    @Test
    void makingALinkForgetsTheOnesThatHaveEnded() {
        ViewLinks.Link old = links.create(alice, sketch);
        jdbc.sql("update view_links set expires_at = now() - interval '1 second' where token = :t").param("t", old.token()).update();

        links.create(alice, sketch);

        int left = jdbc.sql("select count(*) from view_links where token = :t").param("t", old.token()).query(Integer.class).single();
        assertEquals(0, left);
    }
}
