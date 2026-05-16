# Media retention policy

Purpose: keep beta uploads inside disk budget while preserving transcript metadata needed for meeting history and audits.

## Defaults

| Data class | Default retention | Cleanup path |
| --- | ---: | --- |
| Raw audio chunks | 30 days | `media_retention` command deletes files for old chunks, dry-run first. |
| Context uploads | 30 days for raw/source payloads after embeddings/chunks verified | Manual review until dedicated context cleanup exists. |
| Generated artifacts | 30 days for downloadable files | Manual review until artifact file cleanup exists. Metadata can remain. |
| Transcript metadata | Retained with meeting record | Do not delete through media cleanup. |
| Backups | At least 7 daily backups, plus latest restore-tested backup before destructive cleanup | Managed by ops backup process. |

## Settings

Configured in environment and documented in `.env.example`:

- `MEDIA_RETENTION_DAYS=30`
- `MEDIA_RETENTION_DRY_RUN=1`
- `MEDIA_RETENTION_BATCH_SIZE=100`
- `MEDIA_RETENTION_INCLUDE_ACTIVE=0`

Command default remains dry-run unless `--apply` is passed.

## Commands

Dry-run, safe default:

```bash
cd apps/api
uv run --extra dev python manage.py media_retention
```

Dry-run with explicit window:

```bash
cd apps/api
uv run --extra dev python manage.py media_retention --days 30 --batch-size 100
```

Apply deletion after backup proof and review:

```bash
cd apps/api
uv run --extra dev python manage.py media_retention --apply --days 30 --batch-size 100
```

Include active meetings only during emergency disk recovery and after operator approval:

```bash
cd apps/api
uv run --extra dev python manage.py media_retention --apply --include-active
```

## backup-before-delete requirement

Before any command with `--apply`:

1. Confirm latest database backup exists.
2. Confirm media volume/filesystem backup exists.
3. Confirm at least one restore test has succeeded for current environment.
4. Save dry-run JSON output in operations notes.
5. Confirm target paths are under `MEDIA_ROOT` and counts match expectation.

No backup proof means no delete.

## Disk budget warning

CPU-only VPS must stay below 70 GB used. If dry-run shows rapid media growth, reduce retention days, pause public uploads, or move media to larger storage before beta traffic grows.

## Public beta preflight checklist

- [ ] `.env` has media retention settings reviewed.
- [ ] `python manage.py media_retention` dry-run emits JSON summary.
- [ ] Backup and restore proof exists.
- [ ] Apply command tested only against temporary or non-production media first.
- [ ] Active meetings are excluded unless emergency approval exists.
- [ ] Disk alert threshold reviewed before accepting real uploads.
