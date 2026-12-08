FROM node:24-alpine
WORKDIR /app
COPY package.json .
RUN npm install --production
COPY src/ ./src/
COPY public/ ./public/
COPY mock-schemas/ ./mock-schemas/
# ITEM-0114 — file-backed mode-store schrijft naar /app/data.
# docker-compose.yml mount `./services/developer-portaal/data` hierheen.
RUN mkdir -p /app/data
EXPOSE 3010
HEALTHCHECK --interval=15s --timeout=5s --retries=5 \
  CMD node -e "require('http').get('http://localhost:3010/health', r => process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"
CMD ["node", "src/server.js"]
