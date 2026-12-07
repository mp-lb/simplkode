# The remote-control relay (packages/remote-relay). Node runs its TypeScript
# directly (type stripping), so there's no build step.
FROM node:22.23.4-bookworm-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter "@mp-lb/simplkode-remote-relay..."
ENV NODE_ENV=production HOST=0.0.0.0
WORKDIR /app/packages/remote-relay
CMD ["node", "src/main.ts"]
