FROM alpine:latest AS build

RUN apk add --no-cache nodejs npm \
  && npm install -g pnpm@10.33.2

WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/db/package.json packages/db/
COPY packages/pdf/package.json packages/pdf/
RUN pnpm install --frozen-lockfile --prod --filter @kontor/api...

COPY apps/api/src apps/api/src
COPY packages/db/src packages/db/src
COPY packages/db/drizzle packages/db/drizzle
COPY packages/pdf/src packages/pdf/src

FROM alpine:latest

RUN apk add --no-cache nodejs git curl

WORKDIR /app
COPY --from=build /app /app

ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "apps/api/src/index.ts"]
