FROM node:24-alpine

# Beveiligingsfixes van Alpine meenemen, ook als het Node-image daarop
# achterloopt (security.yml, Trivy). Blijft binnen dezelfde Alpine-versie.
RUN apk upgrade --no-cache
WORKDIR /app
COPY package*.json ./
# Alleen runtime-dependencies, exact volgens package-lock.json. Daarna de
# package-managers uit de image: de container start met `node`, tests
# draaien in CI (test.yml), en de npm uit het basisimage brengt een
# kwetsbare tar mee (Trivy HIGH).
RUN npm ci --omit=dev --no-audit --no-fund \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-* /root/.npm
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
