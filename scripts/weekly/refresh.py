"""Refresh the four-week calendar with official amendments after 08:00 KST."""
import base64
import json
from pathlib import Path
import subprocess
import tempfile
from urllib.error import HTTPError
from regional import latest, extract, get
from publish import api, ROOT, REPO, due

BASE=REPO.rsplit("/",1)[0]

def remote(path,token):
    try:
        return api(BASE+"/"+path+"?ref=main",token)
    except HTTPError as exc:
        if exc.code==404: return None
        raise

def payload(file,token):
    if file.get("encoding")!="base64":
        # The contents API does not inline files larger than 1 MB.
        return json.loads(base64.b64decode(api(file["git_url"],token)["content"]))
    return json.loads(base64.b64decode(file["content"]))

def save(path,content,previous,token,message):
    body=dict(branch="main",message=message,content=base64.b64encode(content).decode())
    if previous: body["sha"]=previous["sha"]
    api(BASE+"/"+path,token,body)

def refresh(now,token):
    if now.hour<8: return
    monday=due(now).isoformat()
    as_of=now.date().isoformat()
    path="calendar/"+monday+".json"
    old=remote(path,token)
    if old and payload(old,token)["checked"]>=as_of:
        print("달력 확인 완료",as_of,flush=True)
        return
    period,published,seq=latest(as_of)
    bpath="benchmarks/"+period+".json"
    previous=remote(bpath,token)
    source=f"https://www.index.go.kr/unity/potal/FileDown.do?seq={seq}&id=1240&div=1"
    book=payload(previous,token) if previous else None
    if not book or book["source"]!=source or book["published"]!=published:
        book=extract(get(source),period,published,source)
        encoded=json.dumps(book,ensure_ascii=False,separators=(",",":")).encode()+b"\n"
        save(bpath,encoded,previous,token,"Update official apartment survey "+period)
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        tmp=Path(tmp); benchmark=tmp/"bench.json"; target=tmp/"outlook.json"
        benchmark.write_text(json.dumps(book,ensure_ascii=False))
        args=[str(ROOT/"node")]
        if (ROOT/"editor.env").is_file():args.append("--env-file="+str(ROOT/"editor.env"))
        subprocess.run(args+[str(ROOT/"calendar.cjs"),monday,as_of,str(benchmark),str(target)],check=True,timeout=820)
        data=json.loads(target.read_text())
        if data["start"]!=monday or data["checked"]!=as_of or not isinstance(data["entries"],list):
            raise ValueError("달력 수집 기간 불일치")
        save(path,target.read_bytes(),old,token,"Refresh housing calendar "+as_of)
        print("청약 달력 갱신",as_of,len(data["entries"]),flush=True)
