# https://hub.docker.com/_/node
FROM node:lts-slim

ENV NODE_ENV=production

# Create and change to the app directory.
WORKDIR /usr/src/app

# Copy application dependency manifests to the container image.
# A wildcard is used to ensure both package.json AND package-lock.json are copied.
# Copying this separately prevents re-running npm install on every code change.
COPY package*.json ./

# Install exactly what package-lock.json lists, without dev dependencies.
RUN npm ci --omit=dev && npm cache clean --force

# Copy local code to the container image. Files stay owned by root, so the app
# below cannot modify its own code.
COPY . .

# Service must listen to $PORT environment variable.
# This default value facilitates local development.
ENV PORT=8080

# Run as the image's unprivileged user rather than root.
USER node

# Run the web service on container startup.
CMD [ "npm", "start" ]
