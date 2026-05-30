FROM node:22-alpine

WORKDIR /app

# Install dependencies first (layer caching)
COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

# Create uploads directory
RUN mkdir -p uploads

EXPOSE 5000 5001

CMD ["node", "src/server.js"]
