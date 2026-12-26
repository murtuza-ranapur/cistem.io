package io.cistem.diagram;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * View links: a link that shows one diagram, read-only, to whoever holds it, and ends by itself.
 *
 * An assistant asks for one so that it can open the diagram in a browser and look at what it drew. It is not the
 * owner's share link: that one lasts until the owner turns it off, this one lasts {@link #LIFETIME}.
 */
@Service
public class ViewLinks {

    /** How long a view link works. Long enough to open it and look; short enough that a leaked one is soon useless. */
    public static final Duration LIFETIME = Duration.ofMinutes(15);

    private final JdbcClient jdbc;
    private final DiagramService diagrams;
    private final DiagramRepository stored;

    public ViewLinks(JdbcClient jdbc, DiagramService diagrams, DiagramRepository stored) {
        this.jdbc = jdbc;
        this.diagrams = diagrams;
        this.stored = stored;
    }

    /** A new link to one of the owner's diagrams. */
    public Link create(UUID owner, UUID diagramId) {
        diagrams.get(owner, diagramId);          // refuses a diagram that is not the owner's
        forgetExpired();
        String token = ShareTokens.next();
        Instant expiresAt = Instant.now().plus(LIFETIME);
        jdbc.sql("insert into view_links (token, diagram_id, expires_at) values (:token, :diagram, :expires)")
                .param("token", token).param("diagram", diagramId).param("expires", Timestamp.from(expiresAt))
                .update();
        return new Link(token, expiresAt);
    }

    /** The diagram a link shows, while the link still works. */
    public Optional<Diagram> diagramFor(String token) {
        return stored.findByViewLink(token).map(Diagram::withoutShareToken);
    }

    private void forgetExpired() {
        jdbc.sql("delete from view_links where expires_at <= now()").update();
    }

    public record Link(String token, Instant expiresAt) {}
}
