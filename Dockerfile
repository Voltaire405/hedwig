# syntax=docker/dockerfile:1

FROM node:24-trixie-slim AS assets
WORKDIR /app

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

COPY tsconfig.json vite.config.ts ./
COPY resources resources
RUN npm run build


FROM rust:1.99-slim-trixie AS server
WORKDIR /app

# .cargo/config.toml sends build output to a per-user cache; keep it under the mounted target/...
ENV CARGO_BUILD_BUILD_DIR=/app/target \
    CARGO_INCREMENTAL=0

COPY Cargo.toml Cargo.lock build.rs ./
COPY .cargo/config.toml .cargo/config.toml
COPY src src
COPY database database
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/app/target \
    cargo build --release --locked --bin hedwig \
    && cp target/release/hedwig /usr/local/bin/hedwig

FROM debian:trixie-slim

# Coolify runs health checks with curl and deploy commands, scheduled tasks and its Terminal with sh...
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --home-dir /app --shell /usr/sbin/nologin hedwig \
    && mkdir -p /app/storage/app /app/storage/logs \
    && chown -R hedwig:hedwig /app/storage

WORKDIR /app
USER hedwig

# Docker kills after 10 s; finish in-flight requests before that instead of the framework's 20 s.
ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    SERVER_HOST=0.0.0.0 \
    SERVER_PORT=8000 \
    SERVER_SHUTDOWN_TIMEOUT=8

COPY resources/views resources/views
COPY public public
COPY --from=assets /app/public/build public/build
COPY --from=server /usr/local/bin/hedwig /app/hedwig

EXPOSE 8000 8080
ENTRYPOINT ["/app/hedwig"]
