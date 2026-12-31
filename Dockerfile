FROM node:24-bookworm-slim AS web
WORKDIR /build/client
COPY client/package.json ./
RUN npm install --no-fund --no-audit
COPY client/ ./
COPY public/ ../public/
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server ./server
COPY --from=web /build/public ./public
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4173 DEMO=0
EXPOSE 4173
USER node
CMD ["node","server/index.js"]
