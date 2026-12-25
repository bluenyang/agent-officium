FROM node:26.14.0-bookworm-slim AS node

FROM golang:1.27.5-bookworm AS build
COPY --from=node /usr/local/ /usr/local/
ENV CI=true CGO_ENABLED=0
WORKDIR /src
RUN npm install --global pnpm@12.26.0

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile
COPY apps/server/go.mod apps/server/go.sum apps/server/
RUN cd apps/server && go mod download

COPY apps/ apps/
COPY script/build.sh script/
ARG VERSION=dev
ARG COMMIT=local
RUN VERSION="${VERSION}" COMMIT="${COMMIT}" pnpm build

FROM scratch
ARG VERSION=dev
ARG COMMIT=local
LABEL org.opencontainers.image.source="https://github.com/bluenyang/agent-officium" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.revision="${COMMIT}"
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=build /src/bin/officium /officium
USER 65532:65532
ENV LISTEN_ADDR=0.0.0.0:8080
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 CMD ["/officium", "healthcheck"]
ENTRYPOINT ["/officium"]
