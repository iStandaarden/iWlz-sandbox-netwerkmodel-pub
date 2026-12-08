FROM node:24-alpine
WORKDIR /app
COPY package.json ./
# devDependencies (nock) zijn nodig voor `npm test` in container (ITEM-0047 tester-afkeur 2026-06-04)
RUN npm install
COPY src ./src
EXPOSE 4003
CMD ["node", "src/index.js"]
