# Build context: poc/01-backend-frameworks
FROM oven/bun:1.4.5-slim AS build
WORKDIR /app
COPY candidates/elysia/package.json candidates/elysia/bun.lock ./
RUN bun install --frozen-lockfile --production
COPY candidates/elysia/src src
COPY shared/count-node-deps.mjs /tmp/
RUN bun /tmp/count-node-deps.mjs > /meta.json

FROM oven/bun:1.4.5-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app /app
COPY --from=build /meta.json /meta.json
COPY shared/about.json ./
CMD ["bun", "src/main.ts"]
