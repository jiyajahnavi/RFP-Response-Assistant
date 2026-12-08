
FROM node:22-alpine

WORKDIR /app

# Copy package configuration
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy Angular source code
COPY . .

# Angular development server port
EXPOSE 4200

# Start Angular
CMD ["npx", "ng", "serve", "--host", "0.0.0.0", "--port", "4200"]
