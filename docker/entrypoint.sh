#!/bin/sh
# ──────────────────────────────────────────────────────────────────────────
#  Optional container entrypoint.
#
#  The production image's default CMD is `node server.js` (set in the
#  Dockerfile), so this script is NOT used by default. Wire it in explicitly
#  if you want a single container to wait for the database and, optionally,
#  run migrations before the server boots:
#
#      ENTRYPOINT ["docker/entrypoint.sh"]
#      CMD ["node", "server.js"]
#
#  Behaviour:
#    * Waits for the database TCP port to accept connections (best-effort,
#      bounded by a timeout) so the app doesn't crash-loop on a cold DB.
#    * If RUN_MIGRATIONS_ON_START=true, runs `pnpm db:migrate` once before
#      starting the server.
#
#  ┌────────────────────────────────────────────────────────────────────────┐
#  │  WARNING: RUN_MIGRATIONS_ON_START MUST be `false`/unset when running    │
#  │  more than ONE replica. Concurrent instances would race the same        │
#  │  migration and corrupt state. With >1 replica, run migrations as a       │
#  │  separate one-shot job (see the `migrate` service in                     │
#  │  docker-compose.prod.yml) and keep this flag off here.                   │
#  └────────────────────────────────────────────────────────────────────────┘
#
#  NOTE: the minimal `runner` image does NOT include pnpm or the source/dev
#  deps needed by `db:migrate` (tsx). Use this migrate-on-start path only with
#  an image that has them (e.g. the `builder` stage), or rely entirely on the
#  dedicated one-shot migrate service. The default runner is intentionally lean.
# ──────────────────────────────────────────────────────────────────────────
set -e

# ─── Wait for the database ──────────────────────────────────────────────────
# Parse host:port out of DATABASE_URL_UNPOOLED || DATABASE_URL. Falls back to
# DB_HOST/DB_PORT, then to db:5432 (the compose service name).
DB_CONN="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}"

db_host=""
db_port=""
if [ -n "$DB_CONN" ]; then
  # Strip scheme + credentials, then isolate host and port.
  hostport="$(printf '%s' "$DB_CONN" | sed -E 's#^[a-zA-Z]+://##; s#^[^@]*@##; s#/.*$##; s#\?.*$##')"
  db_host="$(printf '%s' "$hostport" | cut -d: -f1)"
  db_port="$(printf '%s' "$hostport" | cut -s -d: -f2)"
fi

db_host="${db_host:-${DB_HOST:-db}}"
db_port="${db_port:-${DB_PORT:-5432}}"

echo "⏳ Waiting for database at ${db_host}:${db_port}…"
i=0
max_attempts="${DB_WAIT_ATTEMPTS:-60}"
# Dependency-free TCP probe via Node (always present in the image). `nc` is NOT
# installed in node:*-alpine, so don't rely on it.
db_ready() {
  node -e "const s=require('net').createConnection({host:process.argv[1],port:Number(process.argv[2])});s.setTimeout(2000);s.on('connect',()=>{s.end();process.exit(0)});s.on('timeout',()=>{s.destroy();process.exit(1)});s.on('error',()=>process.exit(1));" "$1" "$2" 2>/dev/null
}
until db_ready "$db_host" "$db_port"; do
  i=$((i + 1))
  if [ "$i" -ge "$max_attempts" ]; then
    echo "✗ Database not reachable at ${db_host}:${db_port} after ${max_attempts} attempts; giving up." >&2
    exit 1
  fi
  sleep 1
done
echo "✓ Database is reachable."

# ─── Conditionally run migrations ───────────────────────────────────────────
if [ "${RUN_MIGRATIONS_ON_START:-false}" = "true" ]; then
  echo "⏳ RUN_MIGRATIONS_ON_START=true — applying migrations…"
  pnpm db:migrate
  echo "✓ Migrations applied."
else
  echo "↷ Skipping migrations (RUN_MIGRATIONS_ON_START is not 'true')."
fi

# Hand off to the container's CMD (e.g. `node server.js`).
exec "$@"
