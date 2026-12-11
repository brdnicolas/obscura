# Obscura: one image, the Hono BFF serving the built React front.
# Build from the repo root: docker build -f docker/Dockerfile -t obscura .

FROM node:26-alpine AS build
RUN npm install -g pnpm@10.31.0
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
# Every workspace package.json, so the install layer is cached. Add new packages here.
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/config/package.json packages/config/
COPY packages/immich-adapter/package.json packages/immich-adapter/
COPY packages/ui/package.json packages/ui/
COPY packages/album-tree/package.json packages/album-tree/
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN pnpm turbo run build --filter=@obscura/server --filter=@obscura/web
# Self-contained server folder with production dependencies only.
RUN pnpm --filter @obscura/server deploy --prod --legacy /out \
 && cp -r apps/server/dist /out/dist \
 && cp -r apps/web/dist /out/public

FROM node:26-alpine
ENV NODE_ENV=production PORT=3000 STATIC_DIR=/app/public
WORKDIR /app
COPY --from=build --chown=node:node /out .
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
CMD ["node", "dist/index.js"]
