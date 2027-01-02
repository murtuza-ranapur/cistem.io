# syntax=docker/dockerfile:1
# Build context is the repo root (railway.json sets it); this file lives in backend/.

FROM oven/bun:1.4.4 AS web
WORKDIR /web
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY index.html tsconfig.json ./
COPY scripts scripts
COPY src src
COPY schema schema
COPY shared shared
COPY public public
RUN bun run build
# the app's code the server runs itself (src/server), as one script: see engine/AppCode.java
RUN bun run build:server

FROM eclipse-temurin:25-jdk AS build
WORKDIR /src
COPY backend/gradlew gradlew
COPY backend/gradle gradle
COPY backend/settings.gradle.kts backend/build.gradle.kts backend/gradle.lockfile ./
RUN chmod +x gradlew && ./gradlew --no-daemon dependencies > /dev/null 2>&1 || true
COPY backend/src src
# component types shared with the browser (build.gradle.kts adds ../shared as a resource folder)
COPY shared /shared
COPY --from=web /web/dist src/main/resources/static
COPY --from=web /web/backend/src/main/resources/app-code src/main/resources/app-code
RUN ./gradlew --no-daemon bootJar -x test

FROM eclipse-temurin:25-jre
WORKDIR /app
COPY --from=build /src/build/libs/*.jar app.jar
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+UseSerialGC -Xss512k"
EXPOSE 8080
ENTRYPOINT ["java","-jar","/app/app.jar"]
