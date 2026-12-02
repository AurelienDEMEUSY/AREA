# Build once with Node 24, then copy the same app + node_modules onto each runtime image.
ARG RUNTIME_IMAGE=node:24.23.0-slim
FROM node:24.23.0-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY src src
RUN npx tsc -p tsconfig.json && npm prune --omit=dev --no-audit --no-fund

FROM ${RUNTIME_IMAGE}
WORKDIR /app
COPY --from=build /app /app
COPY about.json ./
