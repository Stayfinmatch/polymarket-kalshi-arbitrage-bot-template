FROM node:22-alpine
WORKDIR /app
COPY package.json server.json glama.json LICENSE ./
COPY bin ./bin
ENV NODE_ENV=production
CMD ["node", "bin/skarbitra-mcp.mjs"]
