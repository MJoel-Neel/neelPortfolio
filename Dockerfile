# Image de production : build Next.js puis migrations + démarrage (npm run start:prod).
FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
COPY . .
# Le build n'a pas besoin de la base (pages dynamiques) ; ces valeurs ne servent qu'à la validation.
ENV DATABASE_URL=postgres://build:build@localhost:5432/build APP_SECRET=build-secret-build-secret-build-secret-123
RUN npm run build

FROM base AS run
ENV NODE_ENV=production
COPY --from=build /app ./
# Les dépendances de développement restent installées : elles servent à `npm run db:seed` et `admin:create`.
RUN mkdir -p /app/storage && chown -R node:node /app/storage /app/.next
USER node
EXPOSE 3000
CMD ["npm", "run", "start:prod"]
