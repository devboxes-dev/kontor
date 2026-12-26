FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/pdf/package.json packages/pdf/package.json

RUN pnpm install --frozen-lockfile --prod --filter @kontor/api...

COPY apps/api/src apps/api/src
COPY packages/db/src packages/db/src
COPY packages/pdf/src packages/pdf/src

USER node
EXPOSE 3000
CMD ["node", "apps/api/src/index.ts"]
