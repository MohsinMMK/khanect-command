# Production Security Checklist

Status: checklist and validation only. No public DNS, proxy, firewall, TLS, or Compose binding changes have been made.

Use before Phase 16 approval packet and before any public exposure.

## Required Validation Command

Run inside API container or `apps/api` environment with production `.env` loaded:

```bash
python manage.py validate_production_env --strict --domain <app-domain>
```

The command must pass without printing secret values. Warnings require documented risk acceptance or fix before public exposure.

## Secrets and Environment

- [ ] `DJANGO_DEBUG=0`.
- [ ] `DJANGO_SECRET_KEY` is strong, unique, stored only on VPS, never committed.
- [ ] `POSTGRES_PASSWORD` is not `meeting_ai_dev` and is long/unique.
- [ ] `.env` permissions reviewed; `.env` not committed.
- [ ] Real domain used only in VPS `.env`, not guessed in repo docs.

## Hosts, CSRF, Cookies, Proxy

- [ ] `DJANGO_ALLOWED_HOSTS` includes `<app-domain>` and no wildcard `*`.
- [ ] `DJANGO_CSRF_TRUSTED_ORIGINS=https://<app-domain>`.
- [ ] `SESSION_COOKIE_SECURE=1`.
- [ ] `CSRF_COOKIE_SECURE=1`.
- [ ] `DJANGO_SECURE_PROXY_SSL_HEADER=1` after trusted HTTPS proxy configured.
- [ ] `SECURE_SSL_REDIRECT=1` only after proxy HTTPS is validated.
- [ ] HSTS staged: start `SECURE_HSTS_SECONDS=0`; raise later after stable HTTPS.
- [ ] Do not enable HSTS preload until all subdomains are HTTPS-ready.

## Public Surface Policy

- [ ] API/web Compose bindings remain localhost-only until approved.
- [ ] `/api/status/` policy recorded via `STATUS_ENDPOINT_PUBLIC`: `public`, `proxy-restricted`, or `auth-required`.
- [ ] `/admin/` exposure policy decided: strong admin credentials plus proxy/IP restriction recommended.
- [ ] Rate-limit policy recorded via `PUBLIC_RATE_LIMIT_POLICY` and implemented at proxy/app before real users.
- [ ] Login/auth abuse controls reviewed.

## Realtime and Providers

- [ ] `CHANNEL_LAYER_BACKEND=redis` for public WebSocket reliability.
- [ ] WebSocket proxy preserves `Host`, `Origin`, cookies, `Upgrade`, and `Connection` headers.
- [ ] Ollama/SearXNG/faster-whisper provider readiness truthfully reflected; degraded provider status accepted only if product copy is honest.
- [ ] CPU-heavy workers remain concurrency=1 on KVM2.

## Data Protection and Recovery

- [ ] `scripts/vps-backup.sh --no-prune` succeeds.
- [ ] Release-gate restore drill passes.
- [ ] Backup path `/opt/khanect/backups/meeting-ai` verified.
- [ ] Media/audio backup plan accepted before real user uploads.
- [ ] Production restore remains approval-gated.

## Logs and Observability

- [ ] Structured logs enabled with `LOG_FORMAT=json`.
- [ ] Logs redact prompts, transcript text, tokens, storage paths, and raw provider output.
- [ ] Request IDs visible in API responses/logs.
- [ ] `/api/health/` and `/api/status/` behavior reviewed.

## Release Gate

- [ ] `docker compose -f infra/docker/compose.prod.yml config` passes.
- [ ] `python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml` passes privately.
- [ ] `python manage.py validate_production_env --strict --domain <app-domain>` passes.
- [ ] Reverse proxy/domain/TLS plan reviewed: `docs/implementation/public-exposure-plan.md`.
- [ ] Rollback plan reviewed.
- [ ] Explicit public exposure approval captured in Phase 16 16-03 packet.

## Non-Negotiable Safety

Do not perform public DNS, proxy, firewall, TLS issuance, Compose public binding, domain purchase, billing, reboot, volume deletion, Docker prune, production DB restore/drop, or destructive rollback without explicit approval.
