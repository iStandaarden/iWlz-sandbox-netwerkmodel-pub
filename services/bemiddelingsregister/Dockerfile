FROM node:24-alpine

WORKDIR /app

# Dependencies eerst (betere Docker cache)
COPY package*.json ./
RUN npm install --production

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
