FROM alpine:latest

RUN apk add --no-cache git curl nodejs npm \
    && npm install -g pnpm@10.33.2

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY packages/db/package.json packages/db/
COPY packages/pdf/package.json packages/pdf/
RUN pnpm install --prod --frozen-lockfile

COPY apps/api apps/api
COPY packages packages

EXPOSE 3000
CMD ["node", "apps/api/src/index.ts"]
