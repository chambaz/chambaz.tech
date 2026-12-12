FROM node:24-bookworm-slim AS assets
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run assets

FROM rust:1.99-bookworm AS build
WORKDIR /app
ENV CARGO_PROFILE_DEV_DEBUG=0
COPY . .
RUN --mount=type=bind,from=assets,source=/app/public,target=/app/public \
    --mount=type=cache,target=/app/target \
    --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/usr/local/cargo/git \
    cargo run --locked -- russet:build && rm _site/.russet-manifest.json

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/_site /srv
COPY LICENSE /srv/LICENSE
EXPOSE 8080
