"""Run locally. Only a new, immutable JSON edition is written to the official repository."""
import base64
import datetime as dt
import fcntl
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parent
REPO = "https://api.github.com/repos/sanda-kr/zipnote/contents/data/weekly"
KST = dt.timezone(dt.timedelta(hours=9))

def due(now):
    monday = now.date() - dt.timedelta(days=now.weekday())
    if now.weekday() == 0 and now.hour < 8:
        monday -= dt.timedelta(days=7)
    return monday

def api(url, token, payload=None):
    headers = {"Accept":"application/vnd.github+json", "User-Agent":"SANDA-Zipnote-Weekly", "Authorization":"Bearer "+token}
    req = Request(url, headers=headers, method="PUT" if payload else "GET", data=json.dumps(payload).encode() if payload else None)
    if payload:
        req.add_header("Content-Type", "application/json")
    with urlopen(req, timeout=35) as res:
        return json.load(res)

def credentials():
    # Use the established account explicitly regardless of the user's active gh account.
    token=subprocess.check_output(["/opt/homebrew/bin/gh","auth","token","--hostname","github.com","--user","sanda-kr"],text=True,timeout=15).strip()
    return token

def publish(now,token):
    files=api(REPO+"?ref=main",token)
    editions=sorted(dt.date.fromisoformat(f["name"][:-5]) for f in files if f["name"].endswith(".json"))
    if not editions:
        raise ValueError("첫 호가 아직 운영에 없습니다")
    issue=editions[-1]+dt.timedelta(days=7)
    if issue>due(now):
        print("최근 호",editions[-1],"다음 발행",issue,"08:00 KST",flush=True)
        return
    slug=issue.isoformat()
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        target=Path(tmp)/(slug+".json")
        args=[str(ROOT/"node")]
        if (ROOT/"editor.env").is_file():
            args.append("--env-file="+str(ROOT/"editor.env"))
        subprocess.run(args+[str(ROOT/"worker.cjs"),slug,str(target)],check=True,timeout=850)
        data=json.loads(target.read_text())
        if data["issue"]!=slug or len(data["market"]["weeks"])!=12 or len(data["market"]["areas"])!=25:
            raise ValueError("호수 또는 거래 산출물 확인 필요")
        body={"branch":"main","message":"Publish the "+slug+" Zipnote weekly edition","content":base64.b64encode(target.read_bytes()).decode()}
        try:
            api(REPO+"/"+slug+".json",token,body)
        except HTTPError as e:
            if e.code not in (409,422):
                raise
            existing=api(REPO+"/"+slug+".json?ref=main",token)
            if json.loads(base64.b64decode(existing["content"]))["issue"]!=slug:
                raise
        print("사이트 배포 접수",slug,flush=True)

if __name__=="__main__":
    with (ROOT/"edition.lock").open("a") as lock:
        try:
            fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:
            sys.exit(0)
        from refresh import refresh
        from research import research, pilot_metrics
        token=credentials()
        now=dt.datetime.now(KST)
        failed=False
        for task in (publish,refresh,research,pilot_metrics):
            try:
                task(now,token)
            except Exception as exc:
                print(task.__name__,type(exc).__name__,str(exc),file=sys.stderr,flush=True)
                failed=True
        sys.exit(int(failed))
