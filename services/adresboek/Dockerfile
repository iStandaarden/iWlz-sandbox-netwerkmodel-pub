FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --production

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
