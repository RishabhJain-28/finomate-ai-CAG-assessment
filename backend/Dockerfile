FROM node:20-alpine

# Prisma needs OpenSSL on Alpine (musl libc distro)
RUN apk add --no-cache openssl

WORKDIR /app

# Install dependencies first (cache layer)
COPY package*.json ./
RUN npm install

# Copy source
COPY . .

# Generate Prisma client
RUN npx prisma generate

# Build NestJS
RUN npm run build

# Startup: push schema (create/sync tables) + run (seeding handled by SeedService on boot)
CMD ["sh", "-c", "npx prisma db push --accept-data-loss && node dist/main"]
