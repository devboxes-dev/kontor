FROM node:24-slim

ENV NODE_ENV=production
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.33.2 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/pdf/package.json packages/pdf/package.json
RUN pnpm install --frozen-lockfile --prod --filter @kontor/api...

COPY apps/api/src apps/api/src
COPY packages/db/src packages/db/src
COPY packages/pdf/src packages/pdf/src

RUN useradd --uid 10001 --create-home --shell /usr/sbin/nologin kontor \
  && chown -R kontor:kontor /app
USER kontor

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT ?? 3000) + '/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "apps/api/src/index.ts"]
