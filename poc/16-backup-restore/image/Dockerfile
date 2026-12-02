# PostgreSQL 18.7 + outils de sauvegarde physique : pgBackRest (APT PGDG) et WAL-G (binaire officiel, somme vérifiée),
# cron pour la planification, zstd/lz4 pour inspecter les archives.
FROM postgres:18.7
ARG PGBACKREST_VERSION=2.60.1
RUN apt-get update \
 && apt-get install -y --no-install-recommends "pgbackrest=${PGBACKREST_VERSION}-*" cron zstd lz4 \
 && rm -rf /var/lib/apt/lists/*
ADD --checksum=sha256:03ead332e08282be8e57dc10762fd2c418ba6a38262f6e3d096252ef45339fd5 \
    https://github.com/wal-g/wal-g/releases/download/v3.0.10/wal-g-pg-24.04-amd64.tar.gz /tmp/walg.tgz
RUN mkdir /tmp/walg && tar -xzf /tmp/walg.tgz -C /tmp/walg && mv /tmp/walg/wal-g* /usr/local/bin/wal-g \
 && rm -rf /tmp/walg /tmp/walg.tgz && wal-g --version && pgbackrest version
