FROM node:20-bookworm-slim

WORKDIR /app

# OpenSSL is required by Prisma's query engine.
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx prisma generate && npm run build

EXPOSE 3000

# Sync the schema on boot (idempotent), then start the app.
CMD ["sh", "-c", "npx prisma db push --skip-generate && npm start"]
