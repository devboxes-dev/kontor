# Two-stage image for the API. The first stage installs production
# dependencies with pnpm; the second is plain Alpine with Node, git and curl.
FROM node:24-alpine AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/db/package.json packages/db/
COPY packages/pdf/package.json packages/pdf/
RUN pnpm install --frozen-lockfile --prod --filter @kontor/api...

FROM alpine:latest
RUN apk add --no-cache nodejs git curl && adduser -D -H kontor
WORKDIR /app
COPY --from=deps /app/node_modules node_modules
COPY --from=deps /app/apps/api/node_modules apps/api/node_modules
COPY --from=deps /app/packages/db/node_modules packages/db/node_modules
COPY --from=deps /app/packages/pdf/node_modules packages/pdf/node_modules
COPY package.json ./
COPY apps/api apps/api
COPY packages/db packages/db
COPY packages/pdf packages/pdf
ENV PORT=3000
EXPOSE 3000
USER kontor
CMD ["node", "apps/api/src/index.ts"]
