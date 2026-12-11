# syntax=docker/dockerfile:1
# Runs `prisma migrate deploy` and exits. Build context: repository root.
FROM node:26-bookworm-slim
# Node 25+ does not include Corepack. Install the pinned pnpm version.
RUN npm install -g pnpm@12.29.0
WORKDIR /repo
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/config/package.json packages/config/
COPY packages/db/package.json packages/db/
RUN pnpm install --frozen-lockfile --filter @kinlore/db...
COPY packages/db packages/db
WORKDIR /repo/packages/db
CMD ["pnpm", "exec", "prisma", "migrate", "deploy"]
