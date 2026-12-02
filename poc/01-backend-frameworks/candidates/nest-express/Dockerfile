# Build context: poc/01-backend-frameworks
FROM node:24.23.0-slim AS build
WORKDIR /app
COPY candidates/nest-express/package.json candidates/nest-express/package-lock.json ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund
COPY candidates/nest-express/ ./
RUN npm run build --if-present && npm prune --omit=dev --legacy-peer-deps --no-audit --no-fund
COPY shared/count-node-deps.mjs /tmp/
RUN node /tmp/count-node-deps.mjs > /meta.json

FROM node:24.23.0-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app /app
COPY --from=build /meta.json /meta.json
COPY shared/about.json ./
CMD ["node", "."]
