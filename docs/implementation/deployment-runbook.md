# Deployment Runbook

Target: Hostinger VPS `194.164.149.3`, Ubuntu 24.04, Docker installed.

## Safety

Do not run public proxy, DNS, firewall, or destructive cleanup without explicit approval.
Deploy app under:

```bash
/opt/khanect/infra/meeting-ai
```

Keep existing services untouched:

- `hermes-agent`
- `agno-app`
- GitHub runners

## Private Health Deploy

```bash
ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3
mkdir -p /opt/khanect/infra/meeting-ai
cd /opt/khanect/infra/meeting-ai
# clone/pull private repo with approved credential path
cp .env.example .env
# edit secrets before start
docker compose -f infra/docker/compose.prod.yml up -d --build
docker compose -f infra/docker/compose.prod.yml ps
curl -fsS http://127.0.0.1:8000/api/health/
```

## Resource Guardrails

- Keep stack around 4GB RAM cap.
- Keep STT/LLM workers concurrency=1.
- Do not expose ports publicly before health/log review.
- Check disk before model downloads.

## Rollback

```bash
cd /opt/khanect/infra/meeting-ai
docker compose -f infra/docker/compose.prod.yml down
```

Volumes are preserved unless `-v` is explicitly used. Do not use `-v` without approval.
