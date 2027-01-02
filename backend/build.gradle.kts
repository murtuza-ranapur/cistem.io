plugins {
    java
    id("org.springframework.boot") version "4.1.4"
    id("io.spring.dependency-management") version "1.1.7"
}

group = "io.cistem"
version = "0.1.0"

java {
    toolchain { languageVersion = JavaLanguageVersion.of(25) }
}

repositories { mavenCentral() }

// resolved versions are pinned in gradle.lockfile (scanned by OSV-Scanner in CI).
// after changing a dependency: ./gradlew dependencies --write-locks
dependencyLocking { lockAllConfigurations() }

extra["springAiVersion"] = "2.0.2"

dependencyManagement {
    imports { mavenBom("org.springframework.ai:spring-ai-bom:${property("springAiVersion")}") }
}

dependencies {
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation("org.springframework.boot:spring-boot-starter-security")
    implementation("org.springframework.boot:spring-boot-starter-oauth2-client")
    implementation("org.springframework.session:spring-session-jdbc")
    // MCP server (Streamable HTTP) + OAuth2 for MCP clients
    implementation("org.springframework.ai:spring-ai-starter-mcp-server-webmvc")
    implementation("org.springaicommunity:mcp-server-security-spring-boot:0.1.14")
    implementation("org.springaicommunity:mcp-authorization-server-spring-boot:0.1.14")
    implementation("org.springframework.boot:spring-boot-starter-jdbc")
    implementation("org.springframework.boot:spring-boot-starter-validation")
    implementation("org.springframework.boot:spring-boot-starter-actuator")
    implementation("org.springframework.boot:spring-boot-starter-flyway")
    runtimeOnly("org.flywaydb:flyway-database-postgresql")
    implementation("org.postgresql:postgresql")
    // runs the app's own TypeScript (bundled by `bun run build:server`) inside the server: see engine/AppCode.java
    implementation("org.graalvm.polyglot:polyglot:25.0.2")
    implementation("org.graalvm.polyglot:js-community:25.0.2")
    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testImplementation("org.springframework.boot:spring-boot-starter-test")
    testImplementation("org.springframework.boot:spring-boot-starter-security-test")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

// shared/component-types.json is read by both the browser and the server
sourceSets { main { resources { srcDir(file("../shared")) } } }

tasks.withType<Test> {
    useJUnitPlatform()
    // manual probes (see src/test/java/io/cistem/probe) are enabled with -Dprobe=…
    listOf("probe", "probe.out").forEach { k -> System.getProperty(k)?.let { systemProperty(k, it) } }
}
