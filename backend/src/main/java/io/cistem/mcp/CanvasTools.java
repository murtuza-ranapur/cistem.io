package io.cistem.mcp;

import io.cistem.diagram.Diagram;
import io.cistem.diagram.DiagramFiles;
import io.cistem.engine.AppCode;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.util.List;
import java.util.Map;

/**
 * Drawing on a diagram of any kind: shapes and the lines between them. Every kind of diagram is stored as a canvas of
 * shapes, so these work on all of them; a free-form diagram is the one that has nothing else.
 *
 * These tools only carry the request. What a request means, and whether it is allowed, is decided by the app's own
 * code (src/server/canvasTools.ts), which makes the same edits the screen makes.
 */
@Component
public class CanvasTools {

    private static final String SHAPES = """
            shapes: [{type, id?, label?, x?, y?, width?, height?, inside?, style?}]
              type: one of list_shape_types, which says what each is for. On a free-form diagram: boxes (rectangle, rounded-box, ellipse, circle, diamond, triangle,
                hexagon, cylinder, document, block-arrow, frame, text, image); flowchart shapes (pill for a start or end, parallelogram for input or output, trapezoid,
                predefined-process, stored-data, display, off-page, multi-document, chevron); people and things (person, cloud, queue, server, browser, mobile, folder,
                file); marks (callout, brace, milestone, divider); and pentagon, octagon, star, cross, two-way-arrow.
                On a system, sequence or class diagram: frame and text. Their own parts (components, lifelines, classes) are added with their own tools.
                Once there, any shape can be moved, styled, put in a frame and removed here.
              id: your own id for it (letters, digits, - or _), so lines in the same call can name it; left out, one is made up and returned.
              x, y: its top-left corner in canvas units. Leave both out and it is put in a free place: nothing is drawn over.
              width, height: left out, the usual size for its type.
              inside: the id of a frame to put it in (the frame may be added earlier in the same call).
              style: e.g. {"fillColor": "blue", "bold": true}; list_shape_types gives every style and its values.""";

    private static final String LINES = """
            lines: [{from, to, id?, type?, label?, fromSide?, toSide?, style?}]
              from, to: ids of the shapes it joins.
              type: left out, the line that kind of diagram draws out of the shape it starts on (a relation out of a class), else a plain arrow.
              fromSide, toSide: top, right, bottom or left. Left out, the line leaves and arrives on whichever sides face each other.
              style: e.g. {"lineDash": "dashed", "endMarker": "none", "route": "elbow"}.""";

    private final Diagrams diagrams;
    private final ObjectMapper om;

    public CanvasTools(Diagrams diagrams, ObjectMapper om) {
        this.diagrams = diagrams;
        this.om = om;
    }

    @McpTool(name = "list_shape_types", description = "What can be drawn on a diagram: every type of shape with its usual size, the types of line, and every style a shape or line can be given with the values it takes. Give a diagram id for what that diagram's kind takes; without one, what a free-form diagram takes.")
    public ObjectNode listShapeTypes(@McpToolParam(description = "Diagram id (omit for a free-form diagram)", required = false) String diagramId) {
        JsonNode model = Json.blank(diagramId) ? null : diagrams.readCanvas(diagramId).path("model");
        return AppCode.canvas("kit", model, om.createObjectNode()).answer();
    }

    @McpTool(name = "create_canvas", description = "Create a free-form diagram, in the given project or the user's default one, and draw on it in the same call. Returns its id and the ids of what was drawn." + ViewTools.LOOK_AFTER_DRAWING + "\n" + SHAPES + "\n" + LINES)
    public ObjectNode createCanvas(@McpToolParam(description = "Title") String title,
                                   @McpToolParam(description = "Shapes to draw (see format)", required = false) List<Map<String, Object>> shapes,
                                   @McpToolParam(description = "Lines between them (see format)", required = false) List<Map<String, Object>> lines,
                                   @McpToolParam(description = Diagrams.PROJECT_PARAM, required = false) String projectId) {
        AppCode.DrawingResult drawn = AppCode.canvas("draw", null, drawing(shapes, lines));
        ObjectNode file = DiagramFiles.create(om, "freeform", title);
        file.set("model", drawn.model());
        Diagram created = diagrams.insert(file, projectId);
        return answer(created, drawn.answer());
    }

    @McpTool(name = "get_canvas", description = "Read a diagram of any kind as the shapes on its canvas, in a short list: every shape with its id, type, label, place, size and the frame it is in, and every line with the shapes it joins. (get_diagram gives the whole document; a system, sequence or class diagram also has its own tools to read it in its own terms.)")
    public ObjectNode getCanvas(@McpToolParam(description = "Diagram id") String diagramId) {
        ObjectNode file = diagrams.readCanvas(diagramId);
        return AppCode.canvas("read", file.path("model"), om.createObjectNode()).answer();
    }

    @McpTool(name = "add_shapes", description = "Draw shapes on a diagram of any kind, and lines between them, in one call. Returns the ids of what was drawn. If anything in the call is refused, nothing is drawn." + ViewTools.LOOK_AFTER_DRAWING + "\n" + SHAPES + "\n" + LINES)
    public ObjectNode addShapes(@McpToolParam(description = "Diagram id") String diagramId,
                                @McpToolParam(description = "Shapes to draw (see format)", required = false) List<Map<String, Object>> shapes,
                                @McpToolParam(description = "Lines between shapes, new or already there (see format)", required = false) List<Map<String, Object>> lines) {
        return run(diagramId, "draw", drawing(shapes, lines));
    }

    @McpTool(name = "connect_shapes", description = "Draw lines between shapes that are already on a diagram (any kind). Returns the lines' ids.\n" + LINES)
    public ObjectNode connectShapes(@McpToolParam(description = "Diagram id") String diagramId,
                                    @McpToolParam(description = "Lines to draw (see format)") List<Map<String, Object>> lines) {
        return run(diagramId, "draw", drawing(null, lines));
    }

    @McpTool(name = "update_shapes", description = """
            Change shapes and lines on a diagram of any kind. Only what is given changes. A change the diagram's kind does not allow is refused, with the reason.
            To see the result as it is drawn, call get_view_link and open the link in a browser.
            shapes: [{id, label?, x?, y?, width?, height?, inside?, style?}]
              x, y: where its top-left corner goes; what is inside a frame moves with it. A line has none: it follows the shapes it joins.
              inside: the id of a frame to put it in, or null to take it out.
              style: fields to set; null puts one back to the usual.""")
    public ObjectNode updateShapes(@McpToolParam(description = "Diagram id") String diagramId,
                                   @McpToolParam(description = "What to change, by id (see format)") List<Map<String, Object>> shapes) {
        ObjectNode request = om.createObjectNode();
        request.set("shapes", om.valueToTree(shapes));
        return run(diagramId, "change", request);
    }

    @McpTool(name = "remove_shapes", description = "Remove shapes and lines from a diagram of any kind, by id. Returns every id that went. What is inside a removed frame stays unless withContents is true. A connection (a system's call, a class relation) goes with either shape it joins; a plain arrow that ended on a removed shape stays, with that end left where it was.")
    public ObjectNode removeShapes(@McpToolParam(description = "Diagram id") String diagramId,
                                   @McpToolParam(description = "Ids of the shapes and lines to remove") List<String> ids,
                                   @McpToolParam(description = "Remove what is inside a removed frame too (default false)", required = false) Boolean withContents) {
        ObjectNode request = om.createObjectNode();
        request.set("ids", om.valueToTree(ids));
        request.put("withContents", Boolean.TRUE.equals(withContents));
        return run(diagramId, "erase", request);
    }

    /** Runs a drawing tool on a stored diagram, saves what it leaves, and answers with what it said. */
    private ObjectNode run(String diagramId, String tool, ObjectNode request) {
        ObjectNode[] said = new ObjectNode[1];
        var saved = diagrams.editCanvas(diagramId, file -> {
            AppCode.DrawingResult result = AppCode.canvas(tool, file.path("model"), request);
            file.set("model", result.model());
            said[0] = result.answer();
        });
        return answer(saved.diagram(), said[0]);
    }

    private ObjectNode drawing(List<Map<String, Object>> shapes, List<Map<String, Object>> lines) {
        ObjectNode request = om.createObjectNode();
        if (shapes != null) request.set("shapes", om.valueToTree(shapes));
        if (lines != null) request.set("lines", om.valueToTree(lines));
        return request;
    }

    /** {diagramId, version} and then what the tool said. */
    private ObjectNode answer(Diagram diagram, ObjectNode said) {
        ObjectNode out = diagrams.savedResult(diagram);
        out.setAll(said);
        return out;
    }
}
