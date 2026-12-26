package io.cistem.mcp;

import io.cistem.diagram.ViewLinks;
import io.cistem.web.CistemProperties;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/** Looking at a diagram: a link an assistant can open in a browser to see it as it is drawn. */
@Component
public class ViewTools {

    private static final String HOW_TO_LOOK = "Open the url in a real browser (one that runs JavaScript) and take a screenshot once the page's <html> element has the attribute data-view-ready. "
            + "The page shows only the diagram, fitted to the window, so choose the window's size for the picture you want. "
            + "A plain page fetch will not show it: the diagram is drawn by the app.";

    /** Said by every tool that draws, so that an assistant looks at what it drew. */
    static final String LOOK_AFTER_DRAWING = " To see the result as it is drawn, call get_view_link and open the link in a browser: check that nothing overlaps and the labels fit, then fix what does not.";

    private final Diagrams diagrams;
    private final ViewLinks links;
    private final CistemProperties properties;
    private final ObjectMapper om;

    public ViewTools(Diagrams diagrams, ViewLinks links, CistemProperties properties, ObjectMapper om) {
        this.diagrams = diagrams;
        this.links = links;
        this.properties = properties;
        this.om = om;
    }

    @McpTool(name = "get_view_link", description = "A link to look at a diagram as it is drawn: use it to check what you made. " + HOW_TO_LOOK
            + " The link is read-only, needs no sign-in, shows the diagram as it is when opened, and stops working after 15 minutes; ask again for a new one.")
    public ObjectNode getViewLink(@McpToolParam(description = "Diagram id") String diagramId,
                                  @McpToolParam(description = "light (default) or dark", required = false) String theme) {
        ViewLinks.Link link = links.create(diagrams.owner(), Diagrams.uuid(diagramId));
        ObjectNode out = om.createObjectNode();
        out.put("url", urlOf(link, theme));
        out.put("expiresAt", link.expiresAt().toString());
        out.put("howToLook", HOW_TO_LOOK);
        return out;
    }

    private String urlOf(ViewLinks.Link link, String theme) {
        String url = properties.publicUrl() + "/app?v=" + link.token();
        boolean dark = "dark".equalsIgnoreCase(theme);
        return dark ? url + "&theme=dark" : url + "&theme=light";
    }
}
