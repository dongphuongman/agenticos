# The browser egress proxy with its configuration baked in, for a deployment that
# builds from the repository (Coolify) and cannot bind-mount a file from it.
# `docker-compose-prod.yml` mounts the same `squid.conf` instead.
FROM ubuntu/squid:6.6-24.04_edge
COPY squid.conf /etc/squid/squid.conf
