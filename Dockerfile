FROM alpine:latest

RUN apk add --no-cache curl git nodejs npm \
  && npm install -g pnpm@10.33.2

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/db/package.json packages/db/
COPY packages/pdf/package.json packages/pdf/
RUN pnpm install --prod --frozen-lockfile --ignore-scripts

COPY packages/db packages/db
COPY packages/pdf packages/pdf
COPY apps/api apps/api

WORKDIR /app/apps/api
EXPOSE 3000
CMD ["node", "src/index.ts"]
