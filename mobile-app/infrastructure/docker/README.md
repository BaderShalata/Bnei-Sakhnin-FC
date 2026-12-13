# infrastructure/docker

Local development stack: PostgreSQL, Redis, Silo (S3-compatible storage), Mailpit, API, admin.

Goal: `docker compose up` yields a working stack from a clean checkout, verified by someone
other than the person who wrote it.

Silo is a maintained fork of MinIO, whose own images can no longer be pulled. The comment on the
`silo` service in `docker-compose.yml` explains the choice and the pin. If a `minio` container
from before the switch is still running, it holds ports 9000 and 9001 and Silo cannot start;
`docker compose -f infrastructure/docker/docker-compose.yml up -d --remove-orphans` removes it.
Silo mounts the same `minio_data` volume, so any local media survives the switch.
