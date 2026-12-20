package io.cistem.engine;

import java.util.Map;

/**
 * Where Organise puts a system diagram, as the server's tools read it. The layout itself is the app's
 * (src/domain/layout.ts), run by {@link AppCode}: nothing is worked out here.
 */
public final class Layout {

    public record Point(int x, int y) {}
    public record Frame(int x, int y, int w, int h) {}
    public record Result(Map<String, Point> positions, Map<String, Frame> frames) {}

    private Layout() {}
}
