FROM node:26-bookworm AS build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build && npm prune --omit=dev

FROM node:26-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3001 \
    DATABASE_PATH=/var/lib/ybar/data/ybar.db UPLOADS_DIR=/var/lib/ybar/uploads
WORKDIR /app/backend
COPY --from=build /app/backend/node_modules ./node_modules
COPY --from=build /app/backend/dist ./dist
COPY --from=build /app/frontend/dist /app/frontend/dist
RUN mkdir -p /var/lib/ybar && chown node:node /var/lib/ybar
USER node
EXPOSE 3001
CMD ["node", "dist/index.js"]
