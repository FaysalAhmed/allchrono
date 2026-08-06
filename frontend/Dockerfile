FROM node:20-alpine AS builder

WORKDIR /app

# Public URL baked into the client bundle at build time (the browser reaches
# the backend via the host-published port 3001). Server-side RSC fetches use
# the runtime API_URL env from docker-compose (http://backend:3001) instead.
ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:20-alpine

WORKDIR /app

# Full install (dev + prod) so `npm test` works inside the container as
# documented in the README. NODE_ENV must NOT be production here, otherwise
# npm skips devDependencies.
COPY package*.json ./
RUN npm ci

# NODE_ENV is set per-process below so `npm test` (run via docker compose exec)
# stays in jest's 'test' mode with the React dev build.
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/next.config.mjs ./next.config.mjs
COPY --from=builder /app/postcss.config.mjs ./postcss.config.mjs

# Sources + jest config so `npm test` works inside the container.
COPY --from=builder /app/src ./src
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/jest.config.js ./jest.config.js
COPY --from=builder /app/jest.setup.ts ./jest.setup.ts

# Sources + jest config so `npm test` works inside the container.
COPY --from=builder /app/src ./src
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/jest.config.js ./jest.config.js
COPY --from=builder /app/jest.setup.ts ./jest.setup.ts

EXPOSE 3000

CMD ["sh", "-c", "NODE_ENV=production npm start"]
