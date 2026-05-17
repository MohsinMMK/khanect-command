# VPS Database Backups

Scope: PostgreSQL database backup for production beta VPS deployment at `/opt/khanect/projects/command`.

Out of scope for 15-03: media/audio file backup and automatic production restore. Production restore or destructive DB changes require explicit approval.

## Paths

- App path: `/opt/khanect/projects/command`
- Compose file: `infra/docker/compose.prod.yml`
- Backup dir: `/opt/khanect/backups/meeting-ai`
- Script: `scripts/vps-backup.sh`

Backup files use this pattern:

```text
meeting-ai-db-YYYYmmdd-HHMMSS-PID.dump
meeting-ai-db-YYYYmmdd-HHMMSS-PID.dump.sha256
meeting-ai-db-YYYYmmdd-HHMMSS-PID.dump.json
```

`*.dump` is PostgreSQL custom format (`pg_dump -Fc`).

## Manual Backup

```bash
ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3
cd /opt/khanect/projects/command
./scripts/vps-backup.sh
```

Useful options:

```bash
./scripts/vps-backup.sh --help
./scripts/vps-backup.sh --dry-run
./scripts/vps-backup.sh --no-prune
```

Config env overrides:

```bash
COMPOSE_FILE=infra/docker/compose.prod.yml \
BACKUP_DIR=/opt/khanect/backups/meeting-ai \
RETENTION_DAYS=14 \
MIN_FREE_MB=2048 \
./scripts/vps-backup.sh
```

The script:

- uses Compose `db` container env (`POSTGRES_USER`, `POSTGRES_DB`)
- writes dump on host under backup dir
- verifies dump catalog with `pg_restore -l`
- writes SHA256 checksum and JSON metadata
- uses a lock file to prevent overlapping runs
- prunes only script-owned `meeting-ai-db-*.dump*` files older than retention

## Verify Existing Backup

```bash
cd /opt/khanect/backups/meeting-ai
sha256sum -c meeting-ai-db-YYYYmmdd-HHMMSS.dump.sha256
cd /opt/khanect/projects/command
docker compose -f infra/docker/compose.prod.yml exec -T db sh -lc 'set -e; tmp=$(mktemp); trap "rm -f \"$tmp\"" EXIT; cat > "$tmp"; pg_restore -l "$tmp" >/dev/null' \
  < /opt/khanect/backups/meeting-ai/meeting-ai-db-YYYYmmdd-HHMMSS-PID.dump
```

## Temporary Restore Drill

This creates a temporary database only. It must not touch production DB.

```bash
cd /opt/khanect/projects/command
DUMP=/opt/khanect/backups/meeting-ai/meeting-ai-db-YYYYmmdd-HHMMSS.dump
TEMP_DB=meeting_ai_restore_$(date -u +%Y%m%d%H%M%S)

docker compose -f infra/docker/compose.prod.yml exec -T db sh -lc 'createdb -U "$POSTGRES_USER" '"$TEMP_DB"
docker compose -f infra/docker/compose.prod.yml exec -T db sh -lc 'pg_restore -U "$POSTGRES_USER" -d '"$TEMP_DB"' --no-owner --no-privileges' < "$DUMP"
docker compose -f infra/docker/compose.prod.yml exec -T db sh -lc 'psql -U "$POSTGRES_USER" -d '"$TEMP_DB"' -Atc "select count(*) from core_workspace;"'
docker compose -f infra/docker/compose.prod.yml exec -T db sh -lc 'dropdb -U "$POSTGRES_USER" --if-exists '"$TEMP_DB"
```

## Release-gate Restore Drill

Default full release gate creates app smoke data in the target DB, then creates a temporary backup artifact, verifies checksum/metadata/catalog, restores into a unique temporary database, validates restored table counts, then drops the temp database:

```bash
cd /opt/khanect/projects/command
python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml
```

Run only the non-destructive restore drill against a retained backup artifact:

```bash
cd /opt/khanect/projects/command
python3 scripts/release-gate-smoke.py \
  --compose-file infra/docker/compose.prod.yml \
  --restore-drill-only \
  --restore-drill-from-dump /opt/khanect/backups/meeting-ai/meeting-ai-db-YYYYmmdd-HHMMSS-PID.dump
```

Restore-drill mode uses temporary restore DB only. Do not restore into production DB without explicit approval.

## Systemd Timer Setup

Write service:

```bash
cat >/etc/systemd/system/khanect-meeting-ai-backup.service <<'EOF'
[Unit]
Description=Khanect Meeting AI database backup
Wants=docker.service
After=docker.service

[Service]
Type=oneshot
WorkingDirectory=/opt/khanect/projects/command
Environment=COMPOSE_FILE=infra/docker/compose.prod.yml
Environment=BACKUP_DIR=/opt/khanect/backups/meeting-ai
Environment=RETENTION_DAYS=14
Environment=MIN_FREE_MB=2048
ExecStart=/opt/khanect/projects/command/scripts/vps-backup.sh
EOF
```

Write timer:

```bash
cat >/etc/systemd/system/khanect-meeting-ai-backup.timer <<'EOF'
[Unit]
Description=Run Khanect Meeting AI database backup daily

[Timer]
OnCalendar=*-*-* 03:15:00
RandomizedDelaySec=30m
Persistent=true
Unit=khanect-meeting-ai-backup.service

[Install]
WantedBy=timers.target
EOF
```

Enable timer after explicit operator approval:

```bash
systemd-analyze verify /etc/systemd/system/khanect-meeting-ai-backup.service /etc/systemd/system/khanect-meeting-ai-backup.timer
systemctl daemon-reload
systemctl enable --now khanect-meeting-ai-backup.timer
systemctl list-timers khanect-meeting-ai-backup.timer
journalctl -u khanect-meeting-ai-backup.service -n 100 --no-pager
```

## Safety Notes

- Do not run `docker compose down`, `docker volume rm`, or production `dropdb` for backups.
- Do not restore into production DB without explicit approval and rollback plan.
- Keep backup dir permissions restrictive (`0700` dir, `0600` files).
- Watch disk: script refuses to run below `MIN_FREE_MB`; keep total disk under project guardrail.
