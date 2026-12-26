FROM node:24-slim

ENV NODE_ENV=production HOME=/home/kontor
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.33.2 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/pdf/package.json packages/pdf/package.json
RUN pnpm install --frozen-lockfile --prod --filter @kontor/worker...

COPY tsconfig.base.json ./
COPY apps/worker apps/worker
COPY packages/db packages/db
COPY packages/pdf packages/pdf

RUN useradd --uid 10001 --user-group --create-home --shell /usr/sbin/nologin kontor
USER kontor

CMD ["node", "apps/worker/src/index.ts"]
