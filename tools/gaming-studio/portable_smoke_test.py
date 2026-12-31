"""Run the actual packaged executable against synthetic cache."""
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.request import urlopen, Request
from steam_sync_test import fixture

with tempfile.TemporaryDirectory() as work:
    root=fixture(work)
    proc=subprocess.Popen([sys.argv[1],"--steam-root",str(root),"--no-browser"],
                          stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding="utf-8")
    try:
        # EXE prints ASCII only, and the URL is random/private per launch.
        assert "SAM Gaming Studio" in proc.stdout.readline()
        url=proc.stdout.readline().strip()
        assert url.startswith("http://127.0.0.1:")
        assert urlopen(url,timeout=10).status==200
        base=url.rsplit("/",1)[0]+"/"
        origin=url.split("/",3)[0]+"//"+url.split("/",3)[2]
        def post(route,body):
            return json.load(urlopen(Request(base+route,data=json.dumps(body).encode(),headers={"Content-Type":"application/json","Origin":origin}),timeout=10))
        assert post("accounts",{})["accounts"]==["12345"]
        assert post("local",{"account":"12345"})["rows"][0]["minutes"]==12500
        assert post("stop",{})["stopped"]
        assert proc.wait(timeout=15)==0
    finally:
        if proc.poll() is None:
            proc.kill();proc.wait()
print("PASS packaged Windows executable: real loopback launch, local import, stop")
