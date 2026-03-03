FROM node:20-alpine

# Prisma needs OpenSSL on Alpine (musl libc distro)
RUN apk add --no-cache openssl

# Optional: install Cloud Custodian in a virtualenv when INSTALL_CUSTODIAN=true
ARG INSTALL_CUSTODIAN=false
RUN if [ "$INSTALL_CUSTODIAN" = "true" ]; then \
      apk add --no-cache python3 py3-pip py3-virtualenv && \
      python3 -m venv /opt/custodian && \
      /opt/custodian/bin/pip install c7n && \
      ln -s /opt/custodian/bin/custodian /usr/local/bin/custodian; \
    fi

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
