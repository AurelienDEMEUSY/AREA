# Build context: poc/01-backend-frameworks
FROM rust:1.100.1-slim AS build
WORKDIR /src
COPY candidates/rust-axum/Cargo.toml candidates/rust-axum/Cargo.lock ./
RUN mkdir src && echo 'fn main(){}' > src/main.rs && cargo build --release --locked && rm -rf src
COPY candidates/rust-axum/src src
RUN touch src/main.rs && cargo build --release --locked \
 && echo "{\"deps\": $(cargo tree -e normal --prefix none --locked | sed 's/ (\*)//' | sort -u | grep -vc '^area-axum'), \"install_kb\": $(du -sk $CARGO_HOME/registry/src | cut -f1)}" > /meta.json

FROM debian:trixie-slim
WORKDIR /app
COPY --from=build /src/target/release/area-axum /app/server
COPY --from=build /meta.json /meta.json
COPY shared/about.json ./
CMD ["/app/server"]
