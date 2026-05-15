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
    return json.loads(django_shell(base, code).strip().splitlines()[-1])


def check_idempotency(base: list[str]) -> dict:
    code = r'''
import json
from django.contrib.auth import get_user_model
from django.test import Client
from core.models import Workspace
User=get_user_model(); u,_=User.objects.get_or_create(username='gate-idem')
u.set_password('gate-pass'); u.save()
w,_=Workspace.objects.get_or_create(slug='gate-idem-ws', defaults={'name':'Gate Idem','owner':u})
client=Client(HTTP_HOST='localhost')
client.login(username='gate-idem', password='gate-pass')
client.post(f'/api/workspaces/{w.id}/switch/')
headers={'HTTP_IDEMPOTENCY_KEY':'release-gate-key'}
first=client.post('/api/meetings/', data=json.dumps({'title':'Gate Once'}), content_type='application/json', **headers)
second=client.post('/api/meetings/', data=json.dumps({'title':'Gate Once'}), content_type='application/json', **headers)
mismatch=client.post('/api/meetings/', data=json.dumps({'title':'Gate Other'}), content_type='application/json', **headers)
print(json.dumps({'first':first.status_code,'second':second.status_code,'mismatch':mismatch.status_code}))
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
from django.test import Client
from core.models import Workspace,Meeting
User=get_user_model(); u,_=User.objects.get_or_create(username='gate-ws')
u.set_password('gate-pass'); u.save()
w,_=Workspace.objects.get_or_create(slug='gate-ws', defaults={'name':'Gate WS','owner':u})
m=Meeting.objects.create(workspace=w,title='Gate WS Meeting')
client=Client(HTTP_HOST='localhost')
client.login(username='gate-ws', password='gate-pass')
print(json.dumps({'meeting_id': str(m.id), 'sessionid': client.cookies['sessionid'].value}))
'''
    ws_data = json.loads(django_shell(base, code).strip().splitlines()[-1])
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
        "auth_workspace": check_auth_workspace(base),
        "websocket_reconnect": check_websocket(base),
        "idempotency": check_idempotency(base),
        "failed_job": check_failed_job(base),
        "backup_restore": check_backup_restore(base),
    }
    print(json.dumps(results, indent=2))
    auth = results["auth_workspace"]
    ok = (
        auth["anonymous_workspaces"] in {401, 403}
        and auth["login"] == 200
        and auth["create_workspace"] == 201
        and auth["switch"] == 200
        and auth["meeting_create"] == 201
        and auth["meeting_workspace"] == auth["active_workspace"]
        and auth["other_switch"] == 404
        and auth["logout"] == 200
        and auth["post_logout_workspaces"] in {401, 403}
        and results["websocket_reconnect"]["first"] == "connected"
        and results["websocket_reconnect"]["second"] == "connected"
        and results["websocket_reconnect"]["anonymous_rejected"] is True
        and results["idempotency"]["first"] == 201
        and results["idempotency"]["second"] == 201
        and results["idempotency"]["mismatch"] == 409
        and results["failed_job"]["job_status"] in {"failed", "dead_letter"}
        and results["backup_restore"]["restored"] is True
    )
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
