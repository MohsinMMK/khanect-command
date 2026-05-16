# Backup/Restore Evidence Template

Copy this template for each approved restore proof. Do not include secrets, private keys, database passwords, session cookies, or full environment dumps.

## Evidence record

- Date/time (UTC):
- Operator:
- Git commit:
- Git branch:
- Host:
- Compose file:
- Command:
- Backup path:
- Backup generated: yes/no
- Checksum result (`sha_verified`):
- Metadata result (`metadata_verified`):
- Catalog result (`catalog_verified`):
- Temp DB name (`temp_db`):
- Workspace count (`workspace_count`):
- Meeting count (`meeting_count`):
- Migration count (`migration_count`):
- Cleanup result (`cleanup`):
- Release gate summary line:
- Final decision: PASS / FAIL / PENDING
- Notes:

## Attachments or saved output

- `backup_restore` JSON:
- `checks` JSON:
- Backup `.sha256` path:
- Backup `.json` metadata path:
- Error output if failed:

## Sample redacted PASS record

- Date/time (UTC): 2026-05-16T00:00:00Z
- Operator: redacted-operator
- Git commit: `abcdef1234567890`
- Git branch: `wave1-18-01`
- Host: `private-compose-host`
- Compose file: `infra/docker/compose.prod.yml`
- Command: `python scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml --restore-drill-only --backup-dir /opt/khanect/backups/meeting-ai --keep-backup`
- Backup path: `/opt/khanect/backups/meeting-ai/meeting-ai-db-YYYYMMDD-HHMMSS-PID.dump`
- Backup generated: yes
- Checksum result (`sha_verified`): true
- Metadata result (`metadata_verified`): true
- Catalog result (`catalog_verified`): true
- Temp DB name (`temp_db`): `meeting_ai_restore_gate_0000000000_deadbeef`
- Workspace count (`workspace_count`): 3
- Meeting count (`meeting_count`): 4
- Migration count (`migration_count`): 42
- Cleanup result (`cleanup`): dropped
- Release gate summary line: `PASS backup_restore: restore drill passed`
- Final decision: PASS
- Notes: Non-destructive restore proof completed against temporary database only.

Sample `backup_restore` JSON:

```json
{
  "restored": true,
  "backup_path": "/opt/khanect/backups/meeting-ai/meeting-ai-db-YYYYMMDD-HHMMSS-PID.dump",
  "backup_generated": true,
  "sha_verified": true,
  "metadata_verified": true,
  "catalog_verified": true,
  "temp_db": "meeting_ai_restore_gate_0000000000_deadbeef",
  "cleanup": "dropped",
  "workspace_count": 3,
  "meeting_count": 4,
  "migration_count": 42
}
```
