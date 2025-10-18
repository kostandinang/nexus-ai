FROM node:20-alpine AS builder

# Install pnpm
RUN npm install -g pnpm

WORKDIR /app

COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --prod --frozen-lockfile

FROM node:20-alpine AS runtime

# Install pnpm
RUN npm install -g pnpm

RUN addgroup -g 1001 -S nodejs
RUN adduser -S orchestrator -u 1001

WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --chown=orchestrator:nodejs . .

RUN pnpm run build

USER orchestrator

EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/api/v1/health').then(r=>r.ok||process.exit(1)).catch(()=>process.exit(1))"

CMD ["pnpm", "start"]