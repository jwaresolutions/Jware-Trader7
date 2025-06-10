FROM node:18-alpine

# Set working directory
WORKDIR /app

# Install dependencies for building
RUN apk add --no-cache git

# Copy package files first for better caching
COPY package*.json ./

# Clear npm cache and install dependencies with force to resolve conflicts
RUN npm cache clean --force && \
    npm install --legacy-peer-deps --force && \
    npm ls ajv || npm install ajv@^8.12.0 --save-dev --legacy-peer-deps

# Copy source code
COPY . .

# Create build directory
RUN mkdir -p build

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --quiet --spider http://0.0.0.0:3000 || exit 1

# Start development server
CMD ["npm", "start"]