"""Normalize the official monthly apartment median tables. Monetary output is 만원."""
import datetime as dt
import hashlib
import io
import json
from pathlib import Path
import re
import sys
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET
from zipfile import ZipFile

INDEX = "https://www.index.go.kr/unify/idx-info.do?idxCd=1240"

def get(url):
    with urlopen(Request(url, headers={"User-Agent": "Zipnote housing research"}), timeout=60) as response:
        return response.read()

def latest(as_of):
    page = get(INDEX).decode()
    docs = []
    for row in re.findall(r"<tr\b[^>]*>.*?</tr>", page, re.S | re.I):
        m = re.search(r"fn_downLoadApndFile\('(\d+)','1240','1'\).*?'(\d\d)\.(\d{1,2})월\s+전국주택가격동향조사\s+통계표\.xlsx", row, re.S)
        posted = re.search(r"20\d\d-\d\d-\d\d",row)
        if m and posted and posted[0] <= as_of:
            docs.append((f"20{m[2]}-{int(m[3]):02}", posted[0], m[1]))
    if not docs:
        raise ValueError("공식 월간 통계표를 확인하지 못했습니다")
    return max(docs)

def extract(data, period, published, source):
    with ZipFile(io.BytesIO(data)) as z:
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        sheet = next(s for s in wb.findall(".//{*}sheet") if s.get("name") == "가격")
        rel = next(v for k,v in sheet.attrib.items() if k.endswith("}id"))
        target = next(n.attrib["Target"] for n in ET.fromstring(z.read("xl/_rels/workbook.xml.rels")) if n.get("Id")==rel)
        strings = ["".join(n.itertext()) for n in ET.fromstring(z.read("xl/sharedStrings.xml"))]
        regions = {}
        months = {}
        with z.open("xl/"+target) as xml:
            for _, row in ET.iterparse(xml,events=("end",)):
                if not row.tag.endswith("}row"): continue
                cells = {}
                for c in row.findall("{*}c"):
                    v=c.findtext("{*}v")
                    if v is not None:
                        cells[re.sub(r"\d+", "", c.attrib["r"])]=strings[int(v)] if c.get("t")=="s" else v
                row.clear()
                if not months:
                    if cells.get("I") != "통계량": raise ValueError("지역 통계표 머리글 변경")
                    dates = [(k,(dt.date(1899,12,30)+dt.timedelta(days=int(v))).isoformat()[:7]) for k,v in cells.items() if v.isdigit() and 40000<int(v)<60000]
                    months=dict(sorted(dates,key=lambda p:p[1])[-6:])
                    if max(months.values())!=period: raise ValueError("공표월 불일치")
                    continue
                if cells.get("G")!="01.아파트" or cells.get("I") not in ("중위매매가","중위전세가"): continue
                code=cells.get("F","")
                # Subregional aggregates without city names cannot stand in for municipalities.
                if cells.get("C") and not cells.get("D"): continue
                prov=cells.get("B","").split(".")[-1]
                if not prov and code!="00000": continue
                region=regions.setdefault(code,dict(code=code,province=prov or "전국",city=cells.get("D",""),ward=cells.get("E","")))
                region["sale" if cells["I"]=="중위매매가" else "lease"]=[round(float(cells[k])/10,1) if re.fullmatch(r"[0-9]+(?:\.[0-9]+)?",cells.get(k,"")) and float(cells[k])>0 else None for k in months]
    regions=[v for v in regions.values() if v.get("sale") and v.get("lease") and (v["sale"][-1] or v["lease"][-1])]
    if len(regions)<150: raise ValueError("시군구 자료 누락")
    return dict(period=period,published=published,source=source,index=INDEX,sha256=hashlib.sha256(data).hexdigest(),months=list(months.values()),regions=regions)

if __name__=="__main__":
    period,published,seq=latest(sys.argv[1]); url=f"https://www.index.go.kr/unity/potal/FileDown.do?seq={seq}&id=1240&div=1"
    Path(sys.argv[2]).write_text(json.dumps(extract(get(url),period,published,url),ensure_ascii=False,separators=(",",":"))+"\n")
