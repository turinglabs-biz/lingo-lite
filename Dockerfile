# Built and run by vps-infrastructure (apps.yaml): a static build served by nginx on port 80, behind Traefik.
FROM node:24-alpine AS build
# The Start Here audio tests decode and measure Clips with ffmpeg and ffprobe (one Alpine package). Build stage only.
RUN apk add --no-cache ffmpeg
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
# Echo models (ADR 0004): downloaded from this repo's GitHub Release at pinned checksums, in their own layer so
# Docker reuses them until the pins change. Learners then download them from this server, never from GitHub.
COPY src/echo/models.ts src/echo/models.ts
COPY scripts/echo-models.ts scripts/echo-models.ts
RUN node scripts/echo-models.ts
COPY . .
RUN npm run catalog:check && npm run audio:check && npm run echo:check && npm test && npm run build

FROM nginx:1.29-alpine
# Voluntary usage counts (ADR 0012): off unless the app's env file sets a token. The image writes nginx.conf with these
# two values when it starts, and the filter keeps it away from nginx's own variables.
ENV POSTHOG_PROJECT_TOKEN="" \
    POSTHOG_HOST="https://eu.i.posthog.com" \
    NGINX_ENVSUBST_FILTER="^POSTHOG_"
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
