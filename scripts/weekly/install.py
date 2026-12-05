"""Install a self-contained worker outside the Desktop for the logged-in macOS user."""
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import tempfile

repo = Path(__file__).resolve().parents[2]
home = Path.home()
root = home / "Library/Application Support/SANDA/Zipnote Weekly"
root.mkdir(mode=0o700,parents=True,exist_ok=True)
node = Path(subprocess.check_output(["node","-p","process.execPath"],text=True).strip())
if int(subprocess.check_output([node,"-p","process.versions.node.split('.')[0]"],text=True)) != 24:
    raise SystemExit("Node 24를 PATH에 두고 실행하세요.")
poppler=os.environ.get("ZIPNOTE_PDFTOTEXT") or shutil.which("pdftotext") or home/".cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/poppler/bin/pdftotext"
if not os.access(poppler,os.X_OK):
    raise SystemExit("ZIPNOTE_PDFTOTEXT에 pdftotext 실행 파일을 지정하세요.")
with tempfile.TemporaryDirectory(dir=root) as folder:
    tmp=Path(folder)
    subprocess.run([str(repo/"node_modules/.bin/esbuild"),"scripts/weekly/build.ts","--bundle","--platform=node","--target=node24","--format=cjs","--outfile="+str(tmp/"worker.cjs")],cwd=repo,check=True)
    subprocess.run([str(repo/"node_modules/.bin/esbuild"),"scripts/weekly/calendar-run.ts","--bundle","--platform=node","--target=node24","--format=cjs","--outfile="+str(tmp/"calendar.cjs")],cwd=repo,check=True)
    subprocess.run([str(repo/"node_modules/.bin/esbuild"),"scripts/research/build.ts","--bundle","--platform=node","--target=node24","--format=cjs","--outfile="+str(tmp/"research.cjs")],cwd=repo,check=True)
    for script in ["refresh.py","regional.py","research.py"]:
        shutil.copy2(repo/"scripts/weekly"/script,tmp/script)
    shutil.copy2(repo/"scripts/research/pilot-stats.mjs",tmp/"pilot-stats.mjs")
    shutil.copy2(node,tmp/"node")
    shutil.copy2(repo/"scripts/weekly/publish.py",tmp/"publish.py")
    for name in ["worker.cjs","calendar.cjs","node","publish.py","refresh.py","regional.py","research.py","research.cjs","pilot-stats.mjs"]:
        os.replace(tmp/name,root/name)
label="kr.sanda.zipnote.weekly"
agent=home/"Library/LaunchAgents"/(label+".plist")
spec=dict(Label=label,ProgramArguments=["/usr/bin/python3",str(root/"publish.py")],WorkingDirectory=str(root),
          StartCalendarInterval={"Hour":8,"Minute":0},StartInterval=3600,RunAtLoad=True,ProcessType="Background",
          EnvironmentVariables={"PATH":"/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin","ZIPNOTE_PDFTOTEXT":str(poppler),"SSL_CERT_FILE":"/etc/ssl/cert.pem","TZ":"Asia/Seoul"},
          StandardOutPath=str(root/"publish.log"),StandardErrorPath=str(root/"error.log"))
target="gui/"+str(os.getuid())
with tempfile.NamedTemporaryFile(dir=agent.parent,delete=False) as f:
    plistlib.dump(spec,f)
os.replace(f.name,agent)
subprocess.run(["launchctl","bootout",target+"/"+label],capture_output=True)
subprocess.run(["launchctl","bootstrap",target,str(agent)],check=True)
print("등록됨",label,root)
