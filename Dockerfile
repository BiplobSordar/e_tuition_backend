
# Node.js production image
FROM node:20-alpine

WORKDIR /app

# Copy dependency files
COPY package.json package-lock.json ./

# Install production dependencies
RUN npm ci --omit=dev

# Copy backend source
COPY . .

# Run as non-root user
USER node

EXPOSE 5000

# Start Express server
CMD ["node", "server.js"]
