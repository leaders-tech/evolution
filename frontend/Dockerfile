# This file builds the production frontend image for Docker and Dokploy.
# Edit this file when frontend build steps, nginx runtime setup, or container ports change.
# Copy a stage pattern here when you add another small static frontend image.
FROM node:26-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG VITE_BACKEND_URL
ENV VITE_BACKEND_URL=${VITE_BACKEND_URL}

RUN npm run build

FROM nginx:1.30.6-alpine-slim AS runtime

COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=builder /app/dist /usr/share/nginx/html

# tlfpaas limits processes per user id across the whole server, and every stock
# nginx image uses id 101. Give our nginx user its own id so we do not share that limit.
RUN sed -i 's/^nginx:x:101:101:/nginx:x:23417:23417:/' /etc/passwd && \
    sed -i 's/^nginx:x:101:/nginx:x:23417:/' /etc/group && \
    grep -q '^nginx:x:23417:23417:' /etc/passwd && \
    chown -R nginx:nginx /var/cache/nginx /usr/share/nginx/html

USER nginx

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
