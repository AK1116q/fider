#!/bin/sh
# Run inside the PostgreSQL 17 tools container. Never include a password in argv or a backup manifest.
set -eu
umask 077
export PGCONNECT_TIMEOUT=8
cd /backups

site() { PGPASSWORD="$LAB_DB_PASSWORD" "$@" -h db -U lab -d lab; }
points() { PGPASSWORD="$POINTS_DB_PASSWORD" "$@" -h pointsdb -U points -d idea_points; }

check_files() {
  sha256sum -c SHA256SUMS
  for dump in site.dump points.dump; do
    pg_restore --exit-on-error --file=/dev/null "$dump"
  done
}

snapshot() (
  stamp=$(date -u +%Y%m%dT%H%M%SZ)
  # Incomplete pairs never appear as successful backups. Random suffix allows concurrent manual runs.
  staging=$(mktemp -d ".partial-$stamp-XXXXXX")
  dest="pair-${staging#.partial-}"
  (
    cd "$staging"
    site pg_dump --format=custom --file=site.dump
    points pg_dump --format=custom --file=points.dump
    sha256sum site.dump points.dump > SHA256SUMS
    check_files
    date -u +%FT%TZ > COMPLETE
  )
  mv -T "$staging" "$dest"
  echo "Backup complete: $dest"
)

select_pair() {
  case "$1" in
    pair-????????T??????Z-??????) ;;
    *) echo "Specify a pair directory name" >&2; exit 2 ;;
  esac
  case "$1" in *[!A-Za-z0-9-]*) exit 2 ;; esac
  test -f "$1/COMPLETE"
  cd "$1"
  check_files
}

restore_empty() {
  # Refuse both writes before restoring either archive if any user schema is populated.
  sql="select count(*) from pg_class c join pg_namespace n on c.relnamespace=n.oid
       where n.nspname !~ '^pg_' and n.nspname <> 'information_schema'"
  for target in site points; do
    if [ "$("$target" psql -XAt -v ON_ERROR_STOP=1 -c "$sql")" != 0 ]; then
      echo "Refusing restore: $target is not empty or unavailable" >&2
      exit 1
    fi
  done
  site pg_restore --exit-on-error --single-transaction < site.dump
  points pg_restore --exit-on-error --single-transaction < points.dump
  echo "Both databases restored"
}

recent() {
  # Only completed pairs count, including after a Docker Desktop restart.
  test -n "$(find . -mindepth 2 -maxdepth 2 -path './pair-*/COMPLETE' -type f -mmin "-$1" -print -quit)"
}

case "${1:-}" in
  once) snapshot ;;
  verify) select_pair "${2:-}" ;;
  restore-empty) select_pair "${2:-}"; restore_empty ;;
  health) recent 1500 ;;
  schedule)
    while true; do
      if ! recent 1440; then snapshot; fi
      sleep 900 &
      wait "$!"
    done ;;
  *) echo "Expected once, verify, restore-empty, health or schedule" >&2; exit 2 ;;
esac
