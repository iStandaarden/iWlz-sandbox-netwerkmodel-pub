FROM node:24-alpine

# Beveiligingsfixes van Alpine meenemen, ook als het Node-image daarop
# achterloopt (security.yml, Trivy). Blijft binnen dezelfde Alpine-versie.
RUN apk upgrade --no-cache

WORKDIR /app

# Dependencies eerst (betere Docker cache)
COPY package*.json ./
# Alleen runtime-dependencies, exact volgens package-lock.json. Daarna de
# package-managers uit de image: de container start met `node`, tests
# draaien in CI (test.yml), en de npm uit het basisimage brengt een
# kwetsbare tar mee (Trivy HIGH).
RUN npm ci --omit=dev --no-audit --no-fund \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-* /root/.npm

# Source code
COPY src/ ./src/

# Migrations (nodig voor npm test — migrations.test.js leest 001_initial.sql)
COPY migrations/ ./migrations/

# Spec-reference (nodig voor npm test — schema.spec-conformantie.test.js
# vergelijkt met iwlz-specs/bemiddelingsregister-1/graphql/Bemiddelingregister.graphql,
# synchrone kopie in spec-reference/)
COPY spec-reference/ ./spec-reference/

# Health check script
RUN echo '#!/bin/sh' > /healthcheck.sh && \
    echo 'wget -qO- http://localhost:3003/health || exit 1' >> /healthcheck.sh && \
    chmod +x /healthcheck.sh

EXPOSE 3003

HEALTHCHECK --interval=15s --timeout=5s --retries=5 \
  CMD /healthcheck.sh

CMD ["node", "src/index.js"]
