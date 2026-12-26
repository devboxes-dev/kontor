FROM node:24-slim AS deps

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.33.2 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/pdf/package.json packages/pdf/package.json

RUN pnpm install --prod --frozen-lockfile --filter @kontor/worker...

FROM node:24-slim AS runtime

ENV NODE_ENV=production

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/worker/node_modules ./apps/worker/node_modules
COPY --from=deps /app/packages/db/node_modules ./packages/db/node_modules
COPY --from=deps /app/packages/pdf/node_modules ./packages/pdf/node_modules

COPY package.json pnpm-workspace.yaml ./
COPY apps/worker/package.json ./apps/worker/package.json
COPY apps/worker/src ./apps/worker/src
COPY packages/db/package.json ./packages/db/package.json
COPY packages/db/src ./packages/db/src
COPY packages/pdf/package.json ./packages/pdf/package.json
COPY packages/pdf/src ./packages/pdf/src

RUN useradd --uid 10001 --create-home --user-group kontor

USER kontor

WORKDIR /app/apps/worker

CMD ["node", "src/index.ts"]
