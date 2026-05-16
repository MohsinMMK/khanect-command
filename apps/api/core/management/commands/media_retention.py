"""Dry-run-first media/audio retention cleanup command."""
from __future__ import annotations

import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils import timezone

from core.models import AudioChunk, Meeting


class Command(BaseCommand):
    help = "Inspect or delete retained media/audio files. Dry-run unless --apply is passed."

    def add_arguments(self, parser):
        parser.add_argument("--apply", action="store_true", help="Delete eligible files and mark rows purged.")
        parser.add_argument("--days", type=int, default=settings.MEDIA_RETENTION_DAYS, help="Retention window in days.")
        parser.add_argument("--batch-size", type=int, default=settings.MEDIA_RETENTION_BATCH_SIZE, help="Maximum old chunks to inspect.")
        parser.add_argument(
            "--include-active",
            action="store_true",
            default=settings.MEDIA_RETENTION_INCLUDE_ACTIVE,
            help="Allow cleanup for active meetings. Default skips active meetings.",
        )

    def handle(self, *args, **options):
        days = max(1, int(options["days"]))
        batch_size = max(1, int(options["batch_size"]))
        include_active = bool(options["include_active"])
        dry_run = not bool(options["apply"])
        cutoff = timezone.now() - timezone.timedelta(days=days)
        media_root = Path(settings.MEDIA_ROOT).resolve()

        summary = {
            "dry_run": dry_run,
            "cutoff": cutoff.isoformat(),
            "eligible_count": 0,
            "deleted_count": 0,
            "skipped_count": 0,
            "errors": [],
        }

        chunks = (
            AudioChunk.objects.select_related("meeting")
            .filter(created_at__lt=cutoff)
            .exclude(storage_path="")
            .order_by("created_at", "id")[:batch_size]
        )

        for chunk in chunks:
            if chunk.meeting.status == Meeting.Status.ACTIVE and not include_active:
                summary["skipped_count"] += 1
                continue

            path = Path(chunk.storage_path)
            try:
                resolved_path = path.resolve()
                resolved_path.relative_to(media_root)
            except (OSError, ValueError) as exc:
                summary["skipped_count"] += 1
                summary["errors"].append({"audio_chunk_id": str(chunk.id), "error": f"unsafe_path: {exc}"})
                continue

            if not resolved_path.exists() or not resolved_path.is_file():
                summary["skipped_count"] += 1
                continue

            summary["eligible_count"] += 1
            if dry_run:
                continue

            try:
                resolved_path.unlink()
                chunk.storage_path = ""
                chunk.status = "purged"
                chunk.save(update_fields=["storage_path", "status", "updated_at"])
                summary["deleted_count"] += 1
            except OSError as exc:
                summary["skipped_count"] += 1
                summary["errors"].append({"audio_chunk_id": str(chunk.id), "error": str(exc)})

        self.stdout.write(json.dumps(summary, sort_keys=True))
