package io.cistem.engine;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Loads the app's code (see {@link AppCode}) in the background once the server is up. */
@Component
class AppCodeWarmUp {

    private static final Logger log = LoggerFactory.getLogger(AppCodeWarmUp.class);

    @EventListener(ApplicationReadyEvent.class)
    void load() {
        Thread.ofPlatform().name("app-code-warm-up").daemon().start(() -> {
            long start = System.nanoTime();
            try { AppCode.warmUp(); log.info("App code loaded in {} ms", (System.nanoTime() - start) / 1_000_000); }
            catch (RuntimeException e) { log.error("App code failed to load", e); }
        });
    }
}
