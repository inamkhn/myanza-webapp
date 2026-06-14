# Builder stage
FROM node:20-alpine AS builder
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
ENV SKIP_ENV_VALIDATION=true

ENV NEXT_PUBLIC_API_URL=https://api.myanza.com
ENV NEXT_PUBLIC_WS_URL=ws://api.myanza.com/graphql
ENV NEXT_PUBLIC_APP_URL=https://myanza.com
ENV NEXT_PUBLIC_SOCKET_URL=https://myanza.com
ENV NEXT_PUBLIC_VERSION=Beta-v1.1.26
ENV NEXT_PUBLIC_VAPID_PUBLIC_KEY=BN0yUs13Hzp0XSID2q1S2jKvrYu7aVY9Wd2UEye0-ikrICqTripyqJnOyATyqbNZL46vclsd1hw0jTIL1QAJphs


COPY package*.json ./
RUN npm ci

COPY . .

# Build Next.js (no need to load .env.dev here)
RUN npx next build

# Production stage
FROM node:20-alpine AS production
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup -g 1001 appgroup \
    && adduser -u 1001 -G appgroup -s /bin/sh -D appuser || true

# Copy standalone build from builder
COPY --from=builder --chown=appuser:appgroup /app/.next/standalone ./
COPY --from=builder --chown=appuser:appgroup /app/.next/static ./.next/static
COPY --from=builder --chown=appuser:appgroup /app/public ./public

EXPOSE 3000

USER appuser

# Use the standalone server
CMD ["node", "server.js"]
