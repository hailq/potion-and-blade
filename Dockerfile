FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY *.js *.html style.css ./
COPY assets/ assets/
USER node
EXPOSE 8080
CMD ["node", "server.js"]
