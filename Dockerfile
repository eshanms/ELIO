FROM node:24-bookworm-slim

WORKDIR /app

# Install dependencies, including build tools
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source
COPY . .

# Build the frontend
RUN npm run build

# Production configuration
ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/data/elio.db

# Persistent database directory
RUN mkdir -p /app/data

EXPOSE 3000

# Run the TypeScript Express server
CMD ["./node_modules/.bin/tsx", "server.ts"]
