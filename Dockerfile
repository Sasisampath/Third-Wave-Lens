# ==============================================================================
# Third Wave Lens — Multi-stage Production Dockerfile for Google Cloud Run
# ==============================================================================

FROM node:22-slim AS builder

WORKDIR /app

# Install dependencies first for layer caching
COPY package.json package-lock.json ./
RUN npm ci

# Copy source and build both Vite client (dist/client) and TypeScript server (dist/server)
COPY tsconfig.json tsconfig.server.json vite.config.ts index.html ./
COPY scripts ./scripts
COPY shared ./shared
COPY server ./server
COPY src ./src
COPY public ./public

RUN npm run build

# ------------------------------------------------------------------------------
# Production runtime stage
# ------------------------------------------------------------------------------
FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled output, SQL migrations, and static assets
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
COPY db ./db

# Run as non-root user provided by official Node image
USER node

EXPOSE 8080

CMD ["node", "dist/server/index.js"]
