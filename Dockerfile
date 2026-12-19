FROM node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund
COPY bin ./bin
COPY src ./src
COPY glama.json ./glama.json
ENV NODE_ENV=production
CMD ["node", "bin/skarbitra-mcp.mjs"]
