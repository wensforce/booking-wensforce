# Build context is this folder (WF-Client).
#
# Stage 1 builds the Expo web app.
# Stage 2 installs the API and copies that build into public/.

FROM node:alpine AS frontend

WORKDIR /app

RUN apk add --no-cache libc6-compat git

COPY WF-Frontend/package.json WF-Frontend/package-lock.json ./
# The lockfile is out of date with package.json, so npm ci fails on current npm.
RUN npm install --no-audit --no-fund

COPY WF-Frontend/ ./

# Compose maps these. An empty value is dropped so WF-Frontend/.env still applies.
ARG EXPO_PUBLIC_API_BASE_URL
ARG EXPO_PUBLIC_DEFAULT_CREDIT
ARG EXPO_PUBLIC_CREDIT_PRICE_5
ARG EXPO_PUBLIC_CREDIT_PRICE_50
ARG EXPO_PUBLIC_WHATSAPP_NUMBER
ARG EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
ARG EXPO_PUBLIC_CAR_IMAGES_API_KEY

ENV CI=1
ENV EXPO_NO_TELEMETRY=1

RUN set -eu; \
    if [ -z "$${EXPO_PUBLIC_API_BASE_URL:-}" ]; then unset EXPO_PUBLIC_API_BASE_URL; fi; \
    if [ -z "$${EXPO_PUBLIC_DEFAULT_CREDIT:-}" ]; then unset EXPO_PUBLIC_DEFAULT_CREDIT; fi; \
    if [ -z "$${EXPO_PUBLIC_CREDIT_PRICE_5:-}" ]; then unset EXPO_PUBLIC_CREDIT_PRICE_5; fi; \
    if [ -z "$${EXPO_PUBLIC_CREDIT_PRICE_50:-}" ]; then unset EXPO_PUBLIC_CREDIT_PRICE_50; fi; \
    if [ -z "$${EXPO_PUBLIC_WHATSAPP_NUMBER:-}" ]; then unset EXPO_PUBLIC_WHATSAPP_NUMBER; fi; \
    if [ -z "$${EXPO_PUBLIC_GOOGLE_MAPS_API_KEY:-}" ]; then unset EXPO_PUBLIC_GOOGLE_MAPS_API_KEY; fi; \
    if [ -z "$${EXPO_PUBLIC_CAR_IMAGES_API_KEY:-}" ]; then unset EXPO_PUBLIC_CAR_IMAGES_API_KEY; fi; \
    npx expo export --platform web


FROM node:alpine AS backend

WORKDIR /app

RUN apk add --no-cache libc6-compat openssl

COPY WF-Backend/package.json WF-Backend/package-lock.json ./
RUN npm ci

COPY WF-Backend/prisma ./prisma
COPY WF-Backend/prisma.config.ts ./

# prisma.config.ts requires DATABASE_URL to load. Generate does not connect.
RUN DATABASE_URL="mysql://user:pass@127.0.0.1:3306/wens_force_client_app" \
    npx prisma generate --schema=prisma/schema.prisma

RUN npm prune --omit=dev

COPY WF-Backend/src ./src
COPY --from=frontend /app/dist ./public

COPY <<'EOF' /usr/local/bin/docker-entrypoint.sh
#!/bin/sh
set -e
if [ -n "${DATABASE_URL:-}" ]; then
  # .env quotes are kept by some loaders. The URL itself has no quotes.
  DATABASE_URL=$(printf '%s' "$DATABASE_URL" | tr -d '"' | tr -d "'")
  # localhost inside this container is the container, not the Windows host.
  DATABASE_URL=$(printf '%s' "$DATABASE_URL" | sed \
    -e 's#@localhost:#@host.docker.internal:#' \
    -e 's#@127\.0\.0\.1:#@host.docker.internal:#')
  export DATABASE_URL
fi
exec node src/server.js
EOF

RUN chmod +x /usr/local/bin/docker-entrypoint.sh

ENV HOST=0.0.0.0
ENV PORT=3000

EXPOSE 3000

ENTRYPOINT ["docker-entrypoint.sh"]
