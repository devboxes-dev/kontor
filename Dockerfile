FROM alpine:latest

RUN apk add --no-cache nodejs npm git curl \
  && npm install -g pnpm@10.33.2

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/db/package.json packages/db/
COPY packages/pdf/package.json packages/pdf/

RUN pnpm install --frozen-lockfile --prod --filter @kontor/api...

COPY apps/api apps/api
COPY packages/db packages/db
COPY packages/pdf packages/pdf

ENV PORT=3000
EXPOSE 3000

CMD ["node", "apps/api/src/index.ts"]
