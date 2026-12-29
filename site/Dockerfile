# The website, built and served by Bun, for a host that builds a Dockerfile (Coolify).
# Built from the repository root, because the pages also read Cargo.toml and docs/:
#   docker build -f site/Dockerfile --build-arg COOLIFY_FQDN=portico.example -t portico-site .

# The version in site/package.json.
FROM oven/bun:1.5.0-alpine AS bun

FROM bun AS build
WORKDIR /repo/site
COPY site/package.json site/bun.lock site/bunfig.toml ./
RUN bun install --frozen-lockfile
COPY Cargo.toml /repo/
COPY docs/json-output.md /repo/docs/
COPY site ./
# The domain of the site, which Coolify passes by itself: canonical links and the sitemap use it.
ARG COOLIFY_FQDN
RUN : "${COOLIFY_FQDN:?is empty: give the application a domain}" && bun run build

FROM bun
WORKDIR /site
COPY site/server.ts ./
COPY --from=build /repo/site/dist ./dist
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD wget -qO /dev/null "http://127.0.0.1:${PORT:-3000}/" || exit 1
CMD ["bun", "server.ts"]
