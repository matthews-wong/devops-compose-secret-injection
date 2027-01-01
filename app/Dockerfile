# syntax=docker/dockerfile:1.7

# ── Build stage ───────────────────────────────────────────────────────────────
FROM node:22.4.0-alpine3.20@sha256:9fcc1a6da2b9eee38638df75c5f826e06e9c79f5b22b9ce8cd64b188a1aaedfa AS build

WORKDIR /app
COPY package*.json ./
# Frozen install keeps the build reproducible; no devDependencies in final image
RUN npm ci --omit=dev

COPY src/ ./src/

# ── Final stage ───────────────────────────────────────────────────────────────
FROM node:22.4.0-alpine3.20@sha256:9fcc1a6da2b9eee38638df75c5f826e06e9c79f5b22b9ce8cd64b188a1aaedfa

WORKDIR /app

# Non-root user for least-privilege execution
USER node

COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/src ./src

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:8080/healthz || exit 1

CMD ["node", "src/server.js"]
