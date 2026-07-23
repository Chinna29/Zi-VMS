FROM node:20-bookworm-slim

WORKDIR /app

# OpenSSL is required by Prisma's query engine.
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

# Build-time placeholder — prisma.config.ts requires DATABASE_URL for every
# prisma CLI call (including generate); the real URL comes from docker-compose
# at runtime and overrides this.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    DIRECT_URL="postgresql://build:build@localhost:5432/build"

# The prisma schema must be present before npm ci: postinstall runs prisma generate.
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

COPY . .
RUN npx prisma generate && npm run build

EXPOSE 3000

# Sync the schema on boot (idempotent), then start the app.
CMD ["sh", "-c", "npx prisma db push --skip-generate && npm start"]
