FROM node:24-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --production

COPY src ./src
COPY spec-reference ./spec-reference

EXPOSE 4004

CMD ["node", "src/index.js"]
