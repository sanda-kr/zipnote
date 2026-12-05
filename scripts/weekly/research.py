"""Publish one reproducible Seoul contract snapshot per edition. Requires only the existing operator."""
from pathlib import Path
import tempfile
import subprocess
from refresh import remote, save
from publish import ROOT, due

def research(now,token):
    issue=due(now).isoformat()
    filename="research/"+issue+".json.gz"
    if remote(filename,token):
        print("개인 리포트 거래 확인",issue,flush=True)
        return
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        target=Path(tmp)/"research.json.gz"
        subprocess.run([str(ROOT/"node"),str(ROOT/"research.cjs"),issue,str(target)],check=True,timeout=270)
        save(filename,target.read_bytes(),None,token,"Publish Seoul comparison data "+issue)
        print("개인 리포트 거래 발행",issue,flush=True)

def pilot_metrics(now,token):
    import json
    target=ROOT/"pro-metrics.json"
    if target.exists() and now.timestamp()-target.stat().st_mtime<22*3600:
        return
    subprocess.run([str(ROOT/"node"),str(ROOT/"pilot-stats.mjs"),str(target)],check=True,timeout=70)
    report=json.loads(target.read_text())
    print("Pro 체험 발급",report["trialTickets"],"유료 출시 관심",report["priceInterest"],flush=True)
