"""Build a private gaming diary report from a hand-created CSV. No Steam account access."""
import csv
from collections import defaultdict
from datetime import date
import argparse
from html import escape
from pathlib import Path
import sys

STYLE = """*{box-sizing:border-box}body{font:16px/1.6 system-ui,sans-serif;background:#0d1523;color:#e8eef8;margin:0}main{max-width:1000px;margin:auto;padding:30px 16px}h1{font-size:clamp(1.7rem,5vw,2.7rem);margin-bottom:0}p{color:#bdcada}section{border:1px solid #536a83;padding:18px;border-radius:12px;margin:18px 0;background:#17263a}.cards{display:flex;flex-wrap:wrap;gap:14px}.card{flex:1;min-width:150px;padding:12px;border:1px solid #536a83;border-radius:9px}.card b{display:block;font-size:1.55rem;color:#79e3cd}table{width:100%;border-collapse:collapse;overflow-wrap:anywhere}th,td{text-align:left;padding:9px;border-bottom:1px solid #42556a}th{color:#a7e8e1}.changed{background:#263c49}caption{text-align:left;color:#bdcada;margin:8px}a{color:#88f5e1}@media(max-width:500px){table{font-size:13px}th,td{padding:5px}}"""
def safe(value):
    return escape("not available" if value is None else str(value), quote=True)

def page(title, note, body):
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">'
            '<title>'+safe(title)+'</title><style>'+STYLE+'</style></head><body><main><h1>'+safe(title)+'</h1><p>'+safe(note)+'</p>'+body+'</main></body></html>')

def cards(items):
    return '<div class="cards">'+''.join('<div class="card"><span>'+safe(label)+'</span><b>'+safe(value)+'</b></div>' for label,value in items)+'</div>'

def table(headers, rows, highlight=None):
    highlight=highlight or set()
    return ('<section><table><thead><tr>'+''.join('<th scope="col">'+safe(h)+'</th>' for h in headers)
        +'</tr></thead><tbody>'+''.join('<tr'+(' class="changed"' if i in highlight else '')+'>'+''.join('<td>'+safe(value)+'</td>' for value in row)+'</tr>' for i,row in enumerate(rows))+'</tbody></table></section>')

def emit(html, output):
    if output is None:
        print(html)
    else:
        with output.open("x", encoding="utf-8") as file:
            file.write(html+"\n")
        print("Saved local report.")

FIELDS=("date","game","minutes","notes")
MAX_ROWS=10000

def parse_csv(file):
    reader=csv.DictReader(file)
    if tuple(reader.fieldnames or ())!=FIELDS:
        raise ValueError("CSV header must be date,game,minutes,notes")
    rows=[]
    for number,row in enumerate(reader,2):
        if len(rows)>=MAX_ROWS:
            raise ValueError("At most 10,000 sessions.")
        if None in row or any(v is None for v in row.values()):
            raise ValueError(f"Incorrect column count in row {number}")
        try:
            when=date.fromisoformat(row["date"])
            game=row["game"].strip()
            minutes=int(row["minutes"])
            notes=row["notes"].strip()
            if not game or len(game)>120 or not 1<=minutes<=1440 or len(notes)>500:
                raise ValueError("invalid values")
        except (ValueError,TypeError) as error:
            raise ValueError(f"Invalid session in row {number}") from error
        rows.append((when,game,minutes,notes))
    return rows

def summarize(rows, start=None, end=None):
    if start and end and start>end:
        raise ValueError("Start date is after end date.")
    ordered=sorted((r for r in rows if (not start or r[0]>=start) and (not end or r[0]<=end)),key=lambda r:r[0],reverse=True)
    games=defaultdict(lambda:[0,0])
    for when,game,minutes,notes in ordered:
        games[game][0]+=minutes
        games[game][1]+=1
    totals=sorted(((game,values[0],values[1]) for game,values in games.items()),key=lambda r:(-r[1],r[0].casefold()))
    return ordered,totals

def render(rows,start=None,end=None):
    ordered,totals=summarize(rows,start,end)
    total=sum(r[2] for r in ordered)
    body=cards([("Sessions",len(ordered)),("Games",len(totals)),("Total time",f"{total//60} h {total%60} min"),("Active days",len({r[0] for r in ordered}))])
    body+='<h2>Games by playtime</h2>'+table(("Game","Minutes","Sessions"),totals)
    body+='<h2>Session log</h2>'+table(("Date","Game","Minutes","Notes"),ordered)
    return page("Personal gaming diary","Based only on your manually entered session data. No account login, synchronisation, Steam API or changes to achievements.",body)

def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv",type=Path,help="Your CSV of manually recorded local sessions")
    parser.add_argument("--from",dest="start",type=date.fromisoformat)
    parser.add_argument("--to",dest="end",type=date.fromisoformat)
    parser.add_argument("--output",type=Path,help="New local HTML file")
    args=parser.parse_args(argv)
    try:
        if args.csv.stat().st_size>4*1024*1024:
            raise ValueError("CSV exceeds 4 MiB")
        with args.csv.open(encoding="utf-8-sig",newline="") as file:
            rows=parse_csv(file)
        emit(render(rows,args.start,args.end),args.output)
        return 0
    except (OSError,ValueError,csv.Error) as error:
        print("Error: "+str(error),file=sys.stderr)
        return 1
if __name__=="__main__":
    raise SystemExit(main())
