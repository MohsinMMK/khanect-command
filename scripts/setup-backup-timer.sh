#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

usage() {
  cat <<'EOF'
Usage: scripts/setup-backup-timer.sh [--dry-run] [--help]

Install systemd timer + service for 6-hour MinIO backups on VPS host.
Idempotent — safe to run multiple times.

Service: khanect-backup-minio.service
Timer:   khanect-backup-minio.timer
Schedule: every 6 hours (OnCalendar=*-*-* 00/6:00:00), persistent catch-up.

Prerequisites:
  - VPS with systemd (Ubuntu 24.04)
  - Project at /opt/khanect/projects/command
  - scripts/vps-backup-minio.sh functional
EOF
}

DRY_RUN=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --help|-h) usage; exit 0 ;;
    *) echo "unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
  shift
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

SERVICE_NAME="khanect-backup-minio"
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"
TIMER_FILE="/etc/systemd/system/${SERVICE_NAME}.timer"

log() { printf '[%s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }

SERVICE_CONTENT="[Unit]
Description=Khanect Command — MinIO backup (6-hour)
After=network-online.target docker.service
Wants=network-online.target docker.service

[Service]
Type=oneshot
User=root
WorkingDirectory=${PROJECT_ROOT}
ExecStart=${PROJECT_ROOT}/scripts/vps-backup-minio.sh
StandardOutput=journal
StandardError=journal
TimeoutStartSec=1800
PrivateTmp=true
NoNewPrivileges=true
RestrictRealtime=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=${PROJECT_ROOT} /opt/khanect/backups
ReadOnlyPaths=/var/run/docker.sock

[Install]
WantedBy=multi-user.target
"

TIMER_CONTENT="[Unit]
Description=Khanect Command — 6-hour backup timer
Requires=${SERVICE_NAME}.service

[Timer]
OnCalendar=*-*-* 00/6:00:00
Persistent=true
AccuracySec=5min
RandomizedDelaySec=300

[Install]
WantedBy=timers.target
"

if [[ "$DRY_RUN" == "1" ]]; then
  log "DRY RUN — would create:"
  echo "--- ${SERVICE_FILE} ---"
  echo "$SERVICE_CONTENT"
  echo "--- ${TIMER_FILE} ---"
  echo "$TIMER_CONTENT"
  exit 0
fi

# Require root
if [[ "$(id -u)" != "0" ]]; then
  echo "ERROR: must run as root (systemd unit installation requires root)" >&2
  exit 1
fi

# Write service file (overwrite if exists — idempotent)
echo "$SERVICE_CONTENT" > "$SERVICE_FILE"
log "wrote $SERVICE_FILE"

echo "$TIMER_CONTENT" > "$TIMER_FILE"
log "wrote $TIMER_FILE"

# Reload systemd
systemctl daemon-reload

# Enable and start timer
systemctl enable "$SERVICE_NAME.timer"
systemctl start "$SERVICE_NAME.timer"

log "timer installed and started"
systemctl status "$SERVICE_NAME.timer" --no-pager || true
systemctl list-timers "$SERVICE_NAME.timer" --no-pager || true

log "setup-backup-timer complete"
