FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
RUN npx prisma generate

COPY . .
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine

WORKDIR /app

# Full install (dev + prod) so `npm run test` / `npm run seed` work inside the
# container as documented in the README.
COPY package*.json ./
RUN npm ci

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma

# Sources + tsconfigs so jest (unit + e2e) can run inside the container.
COPY --from=builder /app/src ./src
COPY --from=builder /app/test ./test
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/tsconfig.build.json ./tsconfig.build.json

RUN npx prisma generate

EXPOSE 3001

CMD ["node", "dist/main"]
