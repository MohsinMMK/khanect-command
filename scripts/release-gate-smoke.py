#!/usr/bin/env python3
"""Release-gate smoke checks for local or VPS Docker Compose deployment."""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time


def run(cmd: list[str], *, input_text: str | None = None) -> str:
    return subprocess.check_output(cmd, input=input_text, text=True, stderr=subprocess.STDOUT)


def compose(base: list[str], *args: str) -> list[str]:
    return [*base, *args]


def django_shell(base: list[str], code: str) -> str:
    return run(compose(base, "exec", "-T", "api", "python", "manage.py", "shell", "-c", code))


def check_idempotency(base: list[str]) -> dict:
    code = r'''
import json
from django.test import Client
client = Client(HTTP_HOST='localhost')
headers = {'HTTP_IDEMPOTENCY_KEY': 'release-gate-key'}
first = client.post('/api/workspaces/', data=json.dumps({'name':'Gate Workspace','slug':'gate-workspace'}), content_type='application/json', **headers)
second = client.post('/api/workspaces/', data=json.dumps({'name':'Gate Workspace','slug':'gate-workspace'}), content_type='application/json', **headers)
mismatch = client.post('/api/workspaces/', data=json.dumps({'name':'Gate Other','slug':'gate-other'}), content_type='application/json', **headers)
print(json.dumps({'first': first.status_code, 'second': second.status_code, 'mismatch': mismatch.status_code}))
'''
    return json.loads(django_shell(base, code).strip().splitlines()[-1])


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
j=JobRun.objects.create(workspace=w,job_type='artifact.invalid',provider='local-template',input={'artifact_id':str(a.id)},max_attempts=1)
try:
    generate_artifact(str(a.id), str(j.id))
except Exception:
    pass
a.refresh_from_db(); j.refresh_from_db()
print(json.dumps({'artifact_status':a.status,'job_status':j.status,'attempts':j.attempts,'has_error':bool(j.last_error)}))
'''
    return json.loads(django_shell(base, code).strip().splitlines()[-1])


def check_websocket(base: list[str]) -> dict:
    code = r'''
import json
from django.contrib.auth import get_user_model
from core.models import Workspace,Meeting
User=get_user_model(); u,_=User.objects.get_or_create(username='gate-ws')
w,_=Workspace.objects.get_or_create(slug='gate-ws', defaults={'name':'Gate WS','owner':u})
m=Meeting.objects.create(workspace=w,title='Gate WS Meeting')
print(json.dumps({'meeting_id': str(m.id)}))
'''
    meeting = json.loads(django_shell(base, code).strip().splitlines()[-1])["meeting_id"]
    js = f"""
const WebSocket = require('ws');
const url = 'ws://api:8000/ws/meetings/{meeting}/';
function once() {{
  return new Promise((resolve, reject) => {{
    const ws = new WebSocket(url);
    const timer = setTimeout(() => reject(new Error('timeout')), 5000);
    ws.on('message', data => {{ clearTimeout(timer); ws.close(); resolve(JSON.parse(data.toString())); }});
    ws.on('error', reject);
  }});
}}
(async () => {{ const a = await once(); const b = await once(); console.log(JSON.stringify({{first:a.type, second:b.type, meeting:a.meeting_id}})); }})().catch(err => {{ console.error(err); process.exit(1); }});
"""
    output = run(compose(base, "exec", "-T", "web", "node", "-e", js))
    return json.loads(output.strip().splitlines()[-1])


def check_backup_restore(base: list[str]) -> dict:
    stamp = int(time.time())
    dump_path = f"/tmp/meeting_ai_gate_{stamp}.dump"
    run(compose(base, "exec", "-T", "db", "pg_dump", "-U", "meeting_ai", "-d", "meeting_ai", "-Fc", "-f", dump_path))
    run(compose(base, "exec", "-T", "db", "createdb", "-U", "meeting_ai", "meeting_ai_restore_gate"))
    try:
        run(compose(base, "exec", "-T", "db", "pg_restore", "-U", "meeting_ai", "-d", "meeting_ai_restore_gate", dump_path))
        count = run(compose(base, "exec", "-T", "db", "psql", "-U", "meeting_ai", "-d", "meeting_ai_restore_gate", "-Atc", "select count(*) from core_workspace;"))
        return {"restored": True, "workspace_count": int(count.strip() or "0")}
    finally:
        run(compose(base, "exec", "-T", "db", "dropdb", "-U", "meeting_ai", "--if-exists", "meeting_ai_restore_gate"))
        run(compose(base, "exec", "-T", "db", "rm", "-f", dump_path))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--compose-file", default="infra/docker/compose.local.yml")
    args = parser.parse_args()
    base = ["docker", "compose", "-f", args.compose_file]
    results = {
        "websocket_reconnect": check_websocket(base),
        "idempotency": check_idempotency(base),
        "failed_job": check_failed_job(base),
        "backup_restore": check_backup_restore(base),
    }
    print(json.dumps(results, indent=2))
    ok = (
        results["websocket_reconnect"]["first"] == "connected"
        and results["websocket_reconnect"]["second"] == "connected"
        and results["idempotency"]["first"] in {200, 201, 400, 403}
        and results["idempotency"]["second"] in {200, 201, 400, 403}
        and results["idempotency"]["mismatch"] == 409
        and results["failed_job"]["job_status"] in {"failed", "dead_letter"}
        and results["backup_restore"]["restored"] is True
    )
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
