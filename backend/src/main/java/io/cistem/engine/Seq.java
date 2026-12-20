package io.cistem.engine;

import tools.jackson.databind.node.ObjectNode;

import java.util.List;

/**
 * A sequence read from its text, as the server's tools get it. Reading and writing the text is the app's
 * (src/domain/seq.ts), run by {@link AppCode}: nothing is parsed here.
 */
public final class Seq {
    private Seq() {}

    public record Error(int line, String message) {}
    public record Parsed(ObjectNode model, List<Error> errors) {}
}
