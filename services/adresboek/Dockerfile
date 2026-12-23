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
COPY data/ ./data/

# ITEM-0221 — seed apart in /app/seed/ (niet gemount), zodat het
# entrypoint-script hem altijd kan vinden ook als de host-map
# `./services/adresboek/data/` handmatig is geleegd.
COPY data/iwlz_services.seed.json /app/seed/iwlz_services.seed.json

COPY docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh

RUN echo '#!/bin/sh' > /healthcheck.sh && \
    echo 'wget -qO- http://localhost:4000/health || exit 1' >> /healthcheck.sh && \
    chmod +x /healthcheck.sh

EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --retries=5 \
  CMD /healthcheck.sh

ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["node", "src/index.js"]
