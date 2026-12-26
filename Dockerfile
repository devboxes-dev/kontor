FROM alpine:latest

RUN apk add --no-cache git curl nodejs npm \
  && npm install -g pnpm@10.33.2 \
  && npm cache clean --force

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/db/package.json packages/db/
COPY packages/pdf/package.json packages/pdf/

RUN pnpm install --frozen-lockfile --prod --filter @kontor/api...

COPY apps/api/src apps/api/src
COPY packages/db/src packages/db/src
COPY packages/pdf/src packages/pdf/src

EXPOSE 3000
CMD ["pnpm", "--filter", "@kontor/api", "start"]
