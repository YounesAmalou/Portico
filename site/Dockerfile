# The website behind a small web server, for hosts that build a Dockerfile (Coolify).
# Built from the repository root, because the pages also read Cargo.toml and docs/:
#   docker build -f site/Dockerfile --build-arg SITE_URL=https://portico.example/ .

# The version in site/package.json.
FROM oven/bun:1.5.0-alpine AS build
WORKDIR /repo/site
COPY site/package.json site/bun.lock site/bunfig.toml ./
RUN bun install --frozen-lockfile
COPY Cargo.toml /repo/
COPY docs/json-output.md /repo/docs/
COPY site ./
# The address of the site, at the root of a domain: canonical links and the sitemap use it.
ARG SITE_URL
RUN : "${SITE_URL:?set the SITE_URL build argument to the address of the site}" && bun run build

FROM nginx:stable-alpine
COPY site/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/site/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD wget -qO /dev/null http://127.0.0.1/ || exit 1
