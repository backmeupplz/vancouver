# vancouver-live: a static musl binary on Alpine (a shell for the Tugport console). Build context: server/.
FROM rust:1.101-alpine3.22@sha256:4074df0a8c7346e3efd35c42988f66b27d059558ec86158f9a6d523aa3fd3ce5 AS build
RUN apk add --no-cache musl-dev
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
# dependencies first, so code changes rebuild only this crate
RUN mkdir src && echo 'fn main() {}' > src/main.rs && touch src/lib.rs && cargo build --release --locked && rm -rf src
COPY src src
RUN touch src/main.rs src/lib.rs && cargo build --release --locked && mkdir /data

FROM alpine:3.25@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e
# the base image can lag Alpine's security fixes (busybox CVEs, #1788): take them whenever this layer rebuilds
RUN apk upgrade --no-cache
COPY --from=build /src/target/release/vancouver-live /usr/local/bin/vancouver-live
# the volume on /data starts out owned by nobody, so the service never runs as root
COPY --from=build --chown=65534:65534 /data /data
USER 65534:65534
ENV PORT=8080 DATA=/data/live.db
EXPOSE 8080
CMD ["vancouver-live"]
