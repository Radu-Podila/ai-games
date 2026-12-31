# Etapa 1: Vite construiește jocul în dist/.
FROM node:24.24.0-alpine3.25 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Jocul e publicat la https://nexti.ro/ai/, nu la rădăcina domeniului. Codul își
# caută modelele, muzica și vocile pornind de la import.meta.env.BASE_URL, deci
# ajunge să-i spunem lui Vite calea.
RUN npx vite build --base=/ai/

# Etapa 2: nginx fără drepturi de root, doar cu fișierele construite.
FROM nginxinc/nginx-unprivileged:1.30.6-alpine3.24
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html/ai
