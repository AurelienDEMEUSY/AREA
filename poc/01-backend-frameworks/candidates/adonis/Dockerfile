# Build context: poc/01-backend-frameworks
FROM node:24.23.0-slim AS build
WORKDIR /src
COPY candidates/adonis/package.json candidates/adonis/package-lock.json ./
# better-sqlite3 (starter-kit DB driver, unused here) has no prebuilt binary: skip install scripts
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY candidates/adonis/ ./
RUN node ace build && cd build && npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY shared/count-node-deps.mjs /tmp/
RUN cd build && node /tmp/count-node-deps.mjs > /meta.json

FROM node:24.23.0-slim
WORKDIR /app
COPY --from=build /src/build /app
COPY --from=build /meta.json /meta.json
COPY shared/about.json ./
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 LOG_LEVEL=warn APP_KEY=poc-only-not-a-secret-0123456789ab \
    APP_URL=http://localhost:8080 SESSION_DRIVER=cookie DB_DATABASE=db.sqlite3 TZ=UTC
CMD ["node", "bin/server.js"]
