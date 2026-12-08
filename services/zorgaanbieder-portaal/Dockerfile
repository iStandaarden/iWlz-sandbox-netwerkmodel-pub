FROM node:24-alpine
WORKDIR /app
COPY package.json .
RUN npm install --production
COPY src/ ./src/
COPY public/ ./public/
# Migrations (nodig voor npm test — migrations.test.js leest 001_initial.sql)
COPY migrations/ ./migrations/
EXPOSE 3002
HEALTHCHECK --interval=15s --timeout=5s --retries=5 \
  CMD node -e "require('http').get('http://localhost:3002/health', r => process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"
CMD ["node", "src/index.js"]
