#!/bin/sh
# Nightly PostgreSQL backup for the Zi VMS docker stack.
# Add to the HOST crontab, e.g.:
#   15 1 * * * /path/to/Zi-VMS/scripts/backup.sh /path/to/backups
set -eu
DEST="${1:-./backups}"
mkdir -p "$DEST"
STAMP=$(date +%Y-%m-%d)
docker compose exec -T db pg_dump -U vms -d vms | gzip > "$DEST/vms-$STAMP.sql.gz"
# Keep the last 30 days.
find "$DEST" -name "vms-*.sql.gz" -mtime +30 -delete
echo "Backup written: $DEST/vms-$STAMP.sql.gz"
