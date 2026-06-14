# Builder stage
FROM node:20-alpine AS builder

WORKDIR /usr/src/app

# Don't set NODE_ENV=production here - we need dev dependencies for TypeScript build
COPY package*.json ./
# Install all dependencies including dev dependencies for building
RUN npm ci

COPY . .
# Copy .env.dev to .env if it exists (for Prisma migrations)
RUN if [ -f .env.dev ]; then cp .env.dev .env; fi

# Generate Prisma client before building TypeScript
RUN npx prisma generate --schema=prisma/schema.prisma

# Build TypeScript (requires dev dependencies like @types/* and typescript)
RUN npm run build

# Production stage
FROM node:20-alpine AS production

WORKDIR /usr/src/app

ENV NODE_ENV=production

RUN addgroup -g 1001 appgroup && adduser -u 1001 -G appgroup -s /bin/sh -D appuser || true

# Copy package files
COPY package*.json ./

# Install only production dependencies
RUN npm ci --omit=dev --production

# Copy built files and Prisma
COPY --from=builder --chown=appuser:appgroup /usr/src/app/dist ./dist
COPY --from=builder --chown=appuser:appgroup /usr/src/app/node_modules ./node_modules
COPY --from=builder --chown=appuser:appgroup /usr/src/app/prisma ./prisma
COPY --from=builder --chown=appuser:appgroup /usr/src/app/assets ./image-assets
# Note: .env.dev is provided via docker-compose env_file for runtime environment variables

# Create tmp and uploads directories with proper permissions before switching to appuser
RUN mkdir -p /usr/src/app/tmp /usr/src/app/uploads /usr/src/app/assets && \
    chown -R appuser:appgroup /usr/src/app/tmp /usr/src/app/uploads /usr/src/app/assets && \
    chmod -R 755 /usr/src/app/tmp /usr/src/app/uploads /usr/src/app/assets


EXPOSE 4000

USER appuser

# Run migrations and start server
CMD ["sh", "-c", "\
    if [ ! -f /usr/src/app/assets/.initialized ]; then \
    echo '📦 Copying assets to host volume...' && \
    cp -r /usr/src/app/image-assets/* /usr/src/app/assets/ && \
    touch /usr/src/app/assets/.initialized; \
    fi && \
    npx prisma migrate deploy && node dist/src/index.js \
    "]
