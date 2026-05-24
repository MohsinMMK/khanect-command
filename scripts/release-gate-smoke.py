#!/usr/bin/env python3
"""Release-gate smoke checks for local or VPS Docker Compose deployment."""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
from pathlib import Path


def run(cmd: list[str], *, input_text: str | None = None, cwd: str | None = None, env: dict[str, str] | None = None) -> str:
    try:
        return subprocess.check_output(cmd, input=input_text, text=True, stderr=subprocess.STDOUT, cwd=cwd, env=env)
    except subprocess.CalledProcessError as exc:
        output = exc.output or ""
        raise RuntimeError(f"Command failed ({exc.returncode}): {' '.join(cmd)}\n{output[-4000:]}") from exc


def run_with_stdin_file(cmd: list[str], path: Path) -> str:
    with path.open("rb") as handle:
        completed = subprocess.run(cmd, stdin=handle, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, check=True)
    return completed.stdout.decode(errors="replace")


def compose(base: list[str], *args: str) -> list[str]:
    return [*base, *args]


def django_shell(base: list[str], code: str) -> str:
    return run(compose(base, "exec", "-T", "api", "python", "manage.py", "shell", "-c", code))


def last_json_line(output: str) -> dict:
    for line in reversed(output.strip().splitlines()):
        line = line.strip()
        if line.startswith("{") and line.endswith("}"):
            data = json.loads(line)
            if isinstance(data, dict) and "logger" in data and "event" in data:
                continue
            return data
    raise ValueError(f"No JSON object line found in output: {output[-500:]}")


def check_health_status(base: list[str]) -> dict:
    code = r'''
import json
from django.test import Client
client=Client(HTTP_HOST='localhost')
client_get, client_post = client.get, client.post
client.get = lambda *args, **kwargs: client_get(*args, secure=True, **kwargs)
client.post = lambda *args, **kwargs: client_post(*args, secure=True, **kwargs)
health=client.get('/api/health/')
status=client.get('/api/status/')
body=status.json()
readiness=body.get('readiness', {})
providers=body.get('providers', [])
provider_states={item.get('provider'): {'status': item.get('status'), 'failure_count': item.get('failure_count'), 'circuit_open': item.get('circuit_open'), 'has_error': item.get('has_error')} for item in providers}
readiness_states={key: value.get('status') for key, value in readiness.items() if isinstance(value, dict)}
readiness_attention={key: value for key, value in readiness.items() if isinstance(value, dict) and value.get('status') in {'degraded', 'unknown'}}
print(json.dumps({
  'health': health.status_code,
  'status_code': status.status_code,
  'overall': body.get('status'),
  'database': body.get('dependencies', {}).get('database', {}).get('status'),
  'redis': body.get('dependencies', {}).get('redis', {}).get('status'),
  'worker': body.get('dependencies', {}).get('worker', {}).get('status'),
  'worker_count': body.get('dependencies', {}).get('worker', {}).get('worker_count', 0),
  'provider_count': len(providers),
  'providers': providers,
  'provider_states': provider_states,
  'provider_readiness': readiness.get('providers', {}),
  'job_keys': sorted(body.get('jobs', {}).keys()),
  'readiness': readiness,
  'readiness_states': readiness_states,
  'readiness_attention': readiness_attention,
}))
'''
    return last_json_line(django_shell(base, code))


def check_auth_workspace(base: list[str]) -> dict:
    code = r'''
import json, uuid
from django.contrib.auth import get_user_model
from django.test import Client
from core.models import Meeting, Workspace
User=get_user_model()
u,_=User.objects.get_or_create(username='gate-auth', defaults={'email':'gate-auth@example.com'})
u.set_password('gate-pass'); u.save()
other,_=User.objects.get_or_create(username='gate-other', defaults={'email':'gate-other@example.com'})
other.set_password('gate-pass'); other.save()
w,_=Workspace.objects.get_or_create(slug='gate-auth-ws', defaults={'name':'Gate Auth','owner':u})
ow,_=Workspace.objects.get_or_create(slug='gate-other-ws', defaults={'name':'Gate Other','owner':other})
client=Client(HTTP_HOST='localhost')
client_get, client_post = client.get, client.post
client.get = lambda *args, **kwargs: client_get(*args, secure=True, **kwargs)
client.post = lambda *args, **kwargs: client_post(*args, secure=True, **kwargs)
anon=client.get('/api/workspaces/').status_code
login=client.post('/api/auth/login/', data=json.dumps({'username':'gate-auth','password':'gate-pass'}), content_type='application/json')
slug=f'gate-created-{uuid.uuid4().hex[:8]}'
created=client.post('/api/workspaces/', data=json.dumps({'name':'Gate Created','slug':slug}), content_type='application/json')
active=Workspace.objects.get(id=created.json()['id']) if created.status_code == 201 else w
switch=client.post(f'/api/workspaces/{active.id}/switch/')
meeting=client.post('/api/meetings/', data=json.dumps({'title':'Gate Meeting','workspace':str(ow.id)}), content_type='application/json')
other_switch=client.post(f'/api/workspaces/{ow.id}/switch/')
logout=client.post('/api/auth/logout/', data=json.dumps({}), content_type='application/json')
post_logout=client.get('/api/workspaces/').status_code
saved_workspace=None
if meeting.status_code == 201:
    saved_workspace=str(Meeting.objects.get(id=meeting.json()['id']).workspace_id)
print(json.dumps({'anonymous_workspaces':anon,'login':login.status_code,'create_workspace':created.status_code,'switch':switch.status_code,'meeting_create':meeting.status_code,'meeting_workspace':saved_workspace,'active_workspace':str(active.id),'other_switch':other_switch.status_code,'logout':logout.status_code,'post_logout_workspaces':post_logout}))
'''
    return last_json_line(django_shell(base, code))


def check_meeting_dashboard(base: list[str]) -> dict:
    code = r'''
import json, time, uuid
from django.contrib.auth import get_user_model
from django.test import Client
from core.models import GeneratedArtifact, JobRun, Meeting, Workspace
User=get_user_model(); u,_=User.objects.get_or_create(username='gate-dashboard')
u.set_password('gate-pass'); u.save()
w,_=Workspace.objects.get_or_create(slug='gate-dashboard-ws', defaults={'name':'Gate Dashboard','owner':u})
client=Client(HTTP_HOST='localhost')
client_get, client_post = client.get, client.post
client.get = lambda *args, **kwargs: client_get(*args, secure=True, **kwargs)
client.post = lambda *args, **kwargs: client_post(*args, secure=True, **kwargs)
client.login(username='gate-dashboard', password='gate-pass')
client.post(f'/api/workspaces/{w.id}/switch/')
key='meeting-dashboard-'+uuid.uuid4().hex[:8]
first=client.post('/api/meetings/', data=json.dumps({'title':'Dashboard Smoke'}), content_type='application/json', HTTP_IDEMPOTENCY_KEY=key)
second=client.post('/api/meetings/', data=json.dumps({'title':'Dashboard Smoke'}), content_type='application/json', HTTP_IDEMPOTENCY_KEY=key)
meeting_id=first.json()['id']
snap0=client.get(f'/api/meetings/{meeting_id}/snapshot/').json()
seg1=client.post('/api/transcript-segments/', data=json.dumps({'meeting':meeting_id,'speaker':'Gate','text':'First segment'}), content_type='application/json', HTTP_IDEMPOTENCY_KEY='seg-'+uuid.uuid4().hex[:8])
seg2=client.post('/api/transcript-segments/', data=json.dumps({'meeting':meeting_id,'speaker':'Gate','text':'Second segment'}), content_type='application/json', HTTP_IDEMPOTENCY_KEY='seg-'+uuid.uuid4().hex[:8])
snap1=client.get(f'/api/meetings/{meeting_id}/snapshot/').json()
segment_ids=[s['id'] for s in snap1['segments']]
artifact=client.post('/api/artifacts/', data=json.dumps({'meeting':meeting_id,'kind':'chart','title':'Dashboard Chart'}), content_type='application/json', HTTP_IDEMPOTENCY_KEY='art-'+uuid.uuid4().hex[:8])
artifact_id=artifact.json()['id']
job=JobRun.objects.get(input__artifact_id=artifact_id)
artifact_final=GeneratedArtifact.objects.get(id=artifact_id)
job_final=job
deadline=time.time()+45
while time.time() < deadline:
    artifact_final=GeneratedArtifact.objects.get(id=artifact_id)
    job_final=JobRun.objects.get(id=job.id)
    if artifact_final.status == 'ready' or job_final.status == JobRun.Status.DEAD_LETTER:
        break
    time.sleep(1)
snap2=client.get(f'/api/meetings/{meeting_id}/snapshot/').json()
end=client.post(f'/api/meetings/{meeting_id}/end/')
ended_segment=client.post('/api/transcript-segments/', data=json.dumps({'meeting':meeting_id,'text':'Too late'}), content_type='application/json', HTTP_IDEMPOTENCY_KEY='ended-'+uuid.uuid4().hex[:8])
print(json.dumps({
  'create': first.status_code,
  'replay': second.status_code,
  'same_meeting': second.json().get('id') == meeting_id,
  'snapshot_meeting': snap0['meeting']['id'] == meeting_id,
  'transcript_statuses': [seg1.status_code, seg2.status_code],
  'unique_segments': len(set(segment_ids)),
  'segment_count': len(segment_ids),
  'artifact_status': artifact.status_code,
  'artifact_final_status': artifact_final.status,
  'job_final_status': job_final.status,
  'job_last_error': job_final.last_error,
  'snapshot_artifacts': len(snap2['artifacts']),
  'snapshot_jobs': len(snap2['jobs']),
  'event_types': sorted({e['event_type'] for e in snap2['events']}),
  'end': end.status_code,
  'ended_status': end.json().get('status'),
  'ended_segment': ended_segment.status_code,
}))
'''
    return last_json_line(django_shell(base, code))


def check_idempotency(base: list[str]) -> dict:
    code = r'''
import json, uuid
from django.contrib.auth import get_user_model
from django.test import Client
from core.models import Workspace
User=get_user_model(); u,_=User.objects.get_or_create(username='gate-idem')
u.set_password('gate-pass'); u.save()
w,_=Workspace.objects.get_or_create(slug='gate-idem-ws', defaults={'name':'Gate Idem','owner':u})
client=Client(HTTP_HOST='localhost')
client_get, client_post = client.get, client.post
client.get = lambda *args, **kwargs: client_get(*args, secure=True, **kwargs)
client.post = lambda *args, **kwargs: client_post(*args, secure=True, **kwargs)
client.login(username='gate-idem', password='gate-pass')
client.post(f'/api/workspaces/{w.id}/switch/')
headers={'HTTP_IDEMPOTENCY_KEY':'release-gate-key-'+uuid.uuid4().hex[:8]}
first=client.post('/api/meetings/', data=json.dumps({'title':'Gate Once'}), content_type='application/json', **headers)
second=client.post('/api/meetings/', data=json.dumps({'title':'Gate Once'}), content_type='application/json', **headers)
mismatch=client.post('/api/meetings/', data=json.dumps({'title':'Gate Other'}), content_type='application/json', **headers)
print(json.dumps({'first':first.status_code,'second':second.status_code,'mismatch':mismatch.status_code}))
'''
    return last_json_line(django_shell(base, code))


def check_failed_job(base: list[str]) -> dict:
    code = r'''
import json
from django.contrib.auth import get_user_model
from core.models import Workspace,Meeting,GeneratedArtifact,JobRun
from core.tasks import generate_artifact
User=get_user_model(); u,_=User.objects.get_or_create(username='gate-fail')
w,_=Workspace.objects.get_or_create(slug='gate-fail', defaults={'name':'Gate Fail','owner':u})
m=Meeting.objects.create(workspace=w,title='Gate Fail Meeting')
a=GeneratedArtifact.objects.create(workspace=w,meeting=m,kind='invalid',title='Bad Artifact')
j=JobRun.objects.create(workspace=w,job_type='artifact.invalid',provider='local-template',input={'artifact_id':str(a.id),'meeting_id':str(m.id)},max_attempts=1)
try:
    generate_artifact(str(a.id), str(j.id))
except Exception:
    pass
a.refresh_from_db(); j.refresh_from_db()
print(json.dumps({'artifact_status':a.status,'job_status':j.status,'attempts':j.attempts,'has_error':bool(j.last_error)}))
'''
    return last_json_line(django_shell(base, code))


def check_websocket(base: list[str]) -> dict:
    code = r'''
import json
from django.contrib.auth import get_user_model
from django.test import Client
from core.models import Workspace,Meeting
User=get_user_model(); u,_=User.objects.get_or_create(username='gate-ws')
u.set_password('gate-pass'); u.save()
w,_=Workspace.objects.get_or_create(slug='gate-ws', defaults={'name':'Gate WS','owner':u})
m=Meeting.objects.create(workspace=w,title='Gate WS Meeting')
client=Client(HTTP_HOST='localhost')
client_get, client_post = client.get, client.post
client.get = lambda *args, **kwargs: client_get(*args, secure=True, **kwargs)
client.post = lambda *args, **kwargs: client_post(*args, secure=True, **kwargs)
client.login(username='gate-ws', password='gate-pass')
print(json.dumps({'meeting_id': str(m.id), 'sessionid': client.cookies['sessionid'].value}))
'''
    ws_data = last_json_line(django_shell(base, code))
    meeting = ws_data["meeting_id"]
    sessionid = ws_data["sessionid"]
    js = f"""
const WebSocket = require('ws');
const cookie = 'sessionid={sessionid}';
function connect(cookie) {{
  return new Promise((resolve, reject) => {{
    const ws = new WebSocket('ws://api:8000/ws/meetings/{meeting}/', {{ headers: {{ Cookie: cookie, Origin: 'http://localhost:5173' }} }});
    const timer = setTimeout(() => reject(new Error('timeout')), 5000);
    ws.on('message', data => {{ clearTimeout(timer); ws.close(); resolve(JSON.parse(data.toString())); }});
    ws.on('error', reject);
  }});
}}
function anonymousRejected() {{
  return new Promise((resolve) => {{
    const ws = new WebSocket('ws://api:8000/ws/meetings/{meeting}/', {{ headers: {{ Origin: 'http://localhost:5173' }} }});
    const timer = setTimeout(() => {{ ws.close(); resolve(false); }}, 5000);
    ws.on('open', () => {{ clearTimeout(timer); ws.close(); resolve(false); }});
    ws.on('message', () => {{ clearTimeout(timer); ws.close(); resolve(false); }});
    ws.on('error', () => {{ clearTimeout(timer); resolve(true); }});
    ws.on('close', code => {{ clearTimeout(timer); resolve(code !== 1000); }});
  }});
}}
(async () => {{ const a = await connect(cookie); const b = await connect(cookie); const anon = await anonymousRejected(); console.log(JSON.stringify({{first:a.type, second:b.type, meeting:a.meeting_id, anonymous_rejected: anon}})); }})().catch(err => {{ console.error(err); process.exit(1); }});
"""
    output = run(compose(base, "exec", "-T", "web", "node", "-e", js))
    return json.loads(output.strip().splitlines()[-1])


def _safe_temp_db_name() -> str:
    return f"meeting_ai_restore_gate_{int(time.time())}_{uuid.uuid4().hex[:8]}"


def _ensure_safe_temp_db_name(name: str) -> None:
    if not re.fullmatch(r"meeting_ai_restore_gate_[0-9]+_[0-9a-f]{8}", name):
        raise ValueError(f"unsafe restore drill database name: {name}")


def _latest_dump_from_backup_output(output: str, backup_dir: Path) -> Path:
    for line in output.splitlines():
        if "backup_created=" in line:
            value = line.split("backup_created=", 1)[1].split(" ", 1)[0].strip()
            return Path(value)
    dumps = sorted(backup_dir.glob("meeting-ai-db-*.dump"), key=lambda p: p.stat().st_mtime, reverse=True)
    if not dumps:
        raise RuntimeError(f"backup script did not create dump in {backup_dir}")
    return dumps[0]


def _verify_sha256_if_present(dump_path: Path) -> bool:
    sha_path = Path(f"{dump_path}.sha256")
    if not sha_path.exists():
        return False
    run(["sha256sum", "-c", sha_path.name], cwd=str(dump_path.parent))
    return True


def _verify_metadata_if_present(dump_path: Path) -> bool:
    meta_path = Path(f"{dump_path}.json")
    if not meta_path.exists():
        return False
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    expected_size = dump_path.stat().st_size
    if int(meta.get("size_bytes", -1)) != expected_size:
        raise RuntimeError("backup metadata size mismatch")
    if meta.get("sha256"):
        actual = run(["sha256sum", str(dump_path)]).split()[0]
        if actual != meta["sha256"]:
            raise RuntimeError("backup metadata sha256 mismatch")
    return True


def _pipe_dump_to_db(base: list[str], dump_path: Path, script: str, temp_db: str) -> str:
    return run_with_stdin_file(
        compose(base, "exec", "-T", "-e", f"TEMP_DB={temp_db}", "db", "sh", "-lc", script),
        dump_path,
    )


def _count_restored_rows(base: list[str], temp_db: str, table: str) -> int:
    query = f"select count(*) from {table};"
    output = run(compose(base, "exec", "-T", "-e", f"TEMP_DB={temp_db}", "-e", f"QUERY={query}", "db", "sh", "-lc", 'psql -U "$POSTGRES_USER" -d "$TEMP_DB" -Atc "$QUERY"'))
    return int(output.strip() or "0")


def _drop_temp_db(base: list[str], temp_db: str) -> None:
    run(compose(base, "exec", "-T", "-e", f"TEMP_DB={temp_db}", "db", "sh", "-lc", 'dropdb -U "$POSTGRES_USER" --maintenance-db "$POSTGRES_DB" --if-exists "$TEMP_DB"'))


def check_backup_restore(
    base: list[str],
    *,
    compose_file: str,
    restore_drill_from_dump: str | None = None,
    keep_db: bool = False,
    keep_backup: bool = False,
    backup_dir: str | None = None,
) -> dict:
    temp_db = _safe_temp_db_name()
    _ensure_safe_temp_db_name(temp_db)
    generated_backup_dir: Path | None = None
    backup_output = ""
    if restore_drill_from_dump:
        dump_path = Path(restore_drill_from_dump)
        if not dump_path.exists():
            raise FileNotFoundError(f"restore drill dump not found: {dump_path}")
    else:
        generated_backup_dir = Path(backup_dir) if backup_dir else Path(tempfile.mkdtemp(prefix="meeting-ai-gate-backup-"))
        generated_backup_dir.mkdir(parents=True, exist_ok=True)
        env = {**os.environ, "COMPOSE_FILE": compose_file, "BACKUP_DIR": str(generated_backup_dir)}
        backup_output = run(["bash", "scripts/vps-backup.sh", "--no-prune"], env=env)
        dump_path = _latest_dump_from_backup_output(backup_output, generated_backup_dir)

    backup_generated = restore_drill_from_dump is None
    try:
        sha_verified = _verify_sha256_if_present(dump_path)
        metadata_verified = _verify_metadata_if_present(dump_path)
        catalog_script = 'set -e; tmp=$(mktemp); trap "rm -f \"$tmp\"" EXIT; cat > "$tmp"; pg_restore -l "$tmp" >/dev/null'
        _pipe_dump_to_db(base, dump_path, catalog_script, temp_db)
        catalog_verified = True
        _drop_temp_db(base, temp_db)
        run(compose(base, "exec", "-T", "-e", f"TEMP_DB={temp_db}", "db", "sh", "-lc", 'createdb -U "$POSTGRES_USER" --maintenance-db "$POSTGRES_DB" "$TEMP_DB"'))
        restore_script = 'set -e; tmp=$(mktemp); trap "rm -f \"$tmp\"" EXIT; cat > "$tmp"; pg_restore --no-owner --no-privileges -U "$POSTGRES_USER" -d "$TEMP_DB" "$tmp"'
        _pipe_dump_to_db(base, dump_path, restore_script, temp_db)
        workspace_count = _count_restored_rows(base, temp_db, "core_workspace")
        meeting_count = _count_restored_rows(base, temp_db, "core_meeting")
        migration_count = _count_restored_rows(base, temp_db, "django_migrations")
        restored = migration_count > 0
        return {
            "restored": restored,
            "backup_path": str(dump_path),
            "backup_generated": backup_generated,
            "sha_verified": sha_verified,
            "metadata_verified": metadata_verified,
            "catalog_verified": catalog_verified,
            "temp_db": temp_db,
            "cleanup": "kept" if keep_db else "dropped",
            "workspace_count": workspace_count,
            "meeting_count": meeting_count,
            "migration_count": migration_count,
        }
    finally:
        if not keep_db:
            _drop_temp_db(base, temp_db)
        if generated_backup_dir and not keep_backup and not backup_dir:
            shutil.rmtree(generated_backup_dir, ignore_errors=True)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--compose-file", default="infra/docker/compose.local.yml")
    parser.add_argument("--compose-project", default=os.environ.get("COMPOSE_PROJECT_NAME", ""), help="Optional Docker Compose project name, e.g. khanect-command on VPS.")
    parser.add_argument("--skip-backup-restore", action="store_true", help="Skip non-destructive backup restore drill.")
    parser.add_argument("--restore-drill-from-dump", help="Restore drill from existing host-side pg_dump custom-format file.")
    parser.add_argument("--restore-drill-keep-db", action="store_true", help="Keep temporary restore database for inspection.")
    parser.add_argument("--backup-dir", help="Directory for release-gate generated backup artifact. Defaults to temporary directory.")
    parser.add_argument("--keep-backup", action="store_true", help="Keep release-gate generated temporary backup artifact.")
    parser.add_argument("--restore-drill-only", action="store_true", help="Run only the non-destructive backup restore drill.")
    args = parser.parse_args()
    base = ["docker", "compose"]
    if args.compose_project:
        base.extend(["-p", args.compose_project])
    base.extend(["-f", args.compose_file])
    backup_restore = {"skipped": True} if args.skip_backup_restore else check_backup_restore(
        base,
        compose_file=args.compose_file,
        restore_drill_from_dump=args.restore_drill_from_dump,
        keep_db=args.restore_drill_keep_db,
        keep_backup=args.keep_backup,
        backup_dir=args.backup_dir,
    )
    backup_ok = (
        backup_restore.get("skipped") is True
        or (
            backup_restore.get("restored") is True
            and (backup_restore.get("sha_verified") is True or backup_restore.get("backup_generated") is False)
            and (backup_restore.get("metadata_verified") is True or backup_restore.get("backup_generated") is False)
            and backup_restore.get("catalog_verified") is True
            and backup_restore.get("migration_count", 0) > 0
        )
    )
    checks: list[dict] = []

    def record(name: str, passed: bool, detail: str, data: dict | None = None) -> None:
        checks.append({"name": name, "status": "PASS" if passed else "FAIL", "detail": detail, "data": data or {}})

    if args.restore_drill_only:
        record(
            "backup_restore",
            backup_ok,
            "restore drill passed" if backup_ok else "restore drill failed",
            backup_restore,
        )
        results = {"backup_restore": backup_restore, "checks": checks}
        print(json.dumps(results, indent=2))
        print("\nRelease gate summary")
        for check in checks:
            print(f"{check['status']:4} {check['name']}: {check['detail']}")
        return 0 if backup_ok else 1

    results = {
        "health_status": check_health_status(base),
        "auth_workspace": check_auth_workspace(base),
        "meeting_dashboard": check_meeting_dashboard(base),
        "websocket_reconnect": check_websocket(base),
        "idempotency": check_idempotency(base),
        "failed_job": check_failed_job(base),
        "backup_restore": backup_restore,
    }
    health_status = results["health_status"]
    auth = results["auth_workspace"]
    dashboard = results["meeting_dashboard"]
    readiness = health_status.get("readiness", {})
    required_readiness = {"database", "redis", "worker", "providers", "jobs", "outbox", "media_retention", "backup_restore_runbook"}
    readiness_states = health_status.get("readiness_states", {})
    readiness_attention = health_status.get("readiness_attention", {})

    record(
        "health_status",
        health_status["health"] == 200
        and health_status["status_code"] == 200
        and health_status["overall"] in {"ok", "degraded"}
        and health_status["database"] == "ok"
        and health_status["redis"] == "ok"
        and health_status["worker"] == "ok"
        and health_status["worker_count"] >= 1
        and health_status["provider_count"] >= 3
        and "counts" in health_status["job_keys"]
        and "dead_letter_count" in health_status["job_keys"],
        f"overall={health_status.get('overall')} db={health_status.get('database')} redis={health_status.get('redis')} worker={health_status.get('worker')} providers=" + json.dumps(health_status.get('provider_states', {}), sort_keys=True),
        health_status,
    )
    record(
        "beta_readiness",
        required_readiness.issubset(set(readiness.keys())),
        "states=" + json.dumps(readiness_states, sort_keys=True) + " attention_keys=" + ",".join(sorted(readiness_attention.keys())),
        {"readiness": readiness, "attention": readiness_attention},
    )
    record(
        "auth_workspace",
        auth["anonymous_workspaces"] in {401, 403}
        and auth["login"] == 200
        and auth["create_workspace"] == 201
        and auth["switch"] == 200
        and auth["meeting_create"] == 201
        and auth["meeting_workspace"] == auth["active_workspace"]
        and auth["other_switch"] == 404
        and auth["logout"] == 200
        and auth["post_logout_workspaces"] in {401, 403},
        f"login={auth.get('login')} workspace={auth.get('create_workspace')} isolation={auth.get('other_switch')}",
        auth,
    )
    record(
        "meeting_dashboard",
        dashboard["create"] == 201
        and dashboard["replay"] == 201
        and dashboard["same_meeting"] is True
        and dashboard["snapshot_meeting"] is True
        and dashboard["transcript_statuses"] == [201, 201]
        and dashboard["unique_segments"] == 2
        and dashboard["segment_count"] == 2
        and dashboard["artifact_status"] == 201
        and dashboard["artifact_final_status"] == "ready"
        and dashboard["job_final_status"] == "succeeded"
        and dashboard["snapshot_artifacts"] >= 1
        and dashboard["snapshot_jobs"] >= 1
        and "transcript.segment.created" in dashboard["event_types"]
        and "artifact.ready" in dashboard["event_types"]
        and dashboard["end"] == 200
        and dashboard["ended_status"] == "ended"
        and dashboard["ended_segment"] == 400,
        f"meeting={dashboard.get('create')} segments={dashboard.get('segment_count')} artifact={dashboard.get('artifact_final_status')} job={dashboard.get('job_final_status')}",
        dashboard,
    )
    record(
        "websocket_reconnect",
        results["websocket_reconnect"]["first"] == "connected"
        and results["websocket_reconnect"]["second"] == "connected"
        and results["websocket_reconnect"]["anonymous_rejected"] is True,
        f"first={results['websocket_reconnect'].get('first')} second={results['websocket_reconnect'].get('second')}",
        results["websocket_reconnect"],
    )
    record(
        "idempotency",
        results["idempotency"]["first"] == 201
        and results["idempotency"]["second"] == 201
        and results["idempotency"]["mismatch"] == 409,
        f"first={results['idempotency'].get('first')} second={results['idempotency'].get('second')} mismatch={results['idempotency'].get('mismatch')}",
        results["idempotency"],
    )
    record(
        "failed_job",
        results["failed_job"]["job_status"] in {"failed", "dead_letter"},
        f"job_status={results['failed_job'].get('job_status')}",
        results["failed_job"],
    )
    record(
        "backup_restore",
        backup_ok,
        "skipped" if backup_restore.get("skipped") is True else f"restored={backup_restore.get('restored')} catalog={backup_restore.get('catalog_verified')}",
        backup_restore,
    )

    results["checks"] = checks
    print(json.dumps(results, indent=2))
    print("\nRelease gate summary")
    for check in checks:
        print(f"{check['status']:4} {check['name']}: {check['detail']}")

    ok = all(check["status"] == "PASS" for check in checks)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
