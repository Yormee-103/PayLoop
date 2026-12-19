FROM mcr.microsoft.com/devcontainers/base:bookworm

ARG RUST_TOOLCHAIN=1.98.1
ARG STELLAR_CLI_RELEASE=30.0.1

# libdbus-1-3 matches what CI installs for the stellar-cli release build.
RUN apt-get update && \
    apt-get install -y --no-install-recommends libdbus-1-3 && \
    rm -rf /var/lib/apt/lists/*

ENV RUSTUP_HOME=/usr/local/rustup \
    CARGO_HOME=/usr/local/cargo \
    PATH=/usr/local/cargo/bin:$PATH

RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | \
    sh -s -- -y --default-toolchain ${RUST_TOOLCHAIN} --profile minimal \
      --component rustfmt --component clippy && \
    rustup target add wasm32v1-none && \
    chmod -R a+w /usr/local/rustup /usr/local/cargo

RUN curl -sSL -o /tmp/stellar-cli.tar.gz \
      "https://github.com/stellar/stellar-cli/releases/download/v${STELLAR_CLI_RELEASE}/stellar-cli-${STELLAR_CLI_RELEASE}-x86_64-unknown-linux-gnu.tar.gz" && \
    tar xzf /tmp/stellar-cli.tar.gz -C /tmp && \
    mv /tmp/stellar /usr/local/bin/stellar && \
    rm /tmp/stellar-cli.tar.gz && \
    stellar version

USER vscode
