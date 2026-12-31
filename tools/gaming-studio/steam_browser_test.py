"""Integration with real Chromium and synthetic Steam cache; no live account."""
import json
import os
import tempfile
import threading
from pathlib import Path
from unittest.mock import patch
from playwright.sync_api import sync_playwright
from steam_sync_test import fixture
import steam_studio

def run():
    with tempfile.TemporaryDirectory() as work:
        root=fixture(work)
        server,url=steam_studio.make_server(root,Path(__file__).parent)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        def fake_api(root,account,key):
            assert account=="12345" and key=="a"*32
            return {"source":"api","rows":[{"id":101,"name":"Neon Horizon • official fixture","minutes":13000,"recent":200,"last":1798567200,"installed":True}],"at":1798567200,"cacheAt":None}
        def fake_ach(root,account,key,appid):
            assert appid==101 and key=="a"*32
            return {"rows":[{"name":"First light","earned":True,"at":1798567200},{"name":"Second light","earned":False,"at":None}]}
        try:
            with patch.object(steam_studio,"api_snapshot",fake_api),patch.object(steam_studio,"api_achievements",fake_ach),sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
                page=browser.new_page(viewport={"width":1440,"height":1080},accept_downloads=True)
                errors=[];external=[]
                page.on("pageerror",lambda e:errors.append(str(e)))
                page.on("request",lambda r:external.append(r.url) if not r.url.startswith(url.rsplit("/",1)[0]+"/") and r.url.startswith("http") else None)
                page.clock.install()
                page.goto(url)
                page.wait_for_function("document.querySelector('#account').value==='12345'")
                page.click("#local");page.wait_for_selector("text=Neon Horizon")
                assert "268 ч 20 м" in page.inner_text("#metrics")
                assert "4 ч 30 м" in page.inner_text("#metrics")
                assert "Solar Frontier" in page.inner_text("#table")
                assert "NEVER_EXPORT_ME" not in page.content()
                images=os.environ.get("STUDIO_TEST_IMAGES")
                if images:
                    Path(images).mkdir(parents=True,exist_ok=True)
                    page.screenshot(path=str(Path(images)/"sam-steam-live.png"),full_page=True)
                page.fill("#search","Moonlit")
                assert "Moonlit Valley" in page.inner_text("#table") and "Neon Horizon" not in page.inner_text("#table")
                page.fill("#search","")
                page.check("#installed");assert "Solar Frontier" not in page.inner_text("#table")
                page.uncheck("#installed")
                with page.expect_download() as download:
                    page.click("#export")
                csv=Path(download.value.path()).read_text(encoding="utf-8-sig")
                assert '"101","Neon Horizon","12500"' in csv and "12345" not in csv
                config=root/"userdata/12345/config/localconfig.vdf"
                config.write_text(config.read_text().replace('"12500"','"12530"'))
                # Automatic refresh uses the same real endpoint; no fake session generated.
                page.clock.fast_forward(60001)
                page.wait_for_function("document.querySelector('#metrics').textContent.includes('+0 ч 30 м')")
                if images:
                    page.set_viewport_size({"width":390,"height":844})
                    page.screenshot(path=str(Path(images)/"sam-steam-live-mobile.png"),full_page=True)
                for width in [390,320,1280]:
                    page.set_viewport_size({"width":width,"height":844})
                    assert page.evaluate("document.documentElement.scrollWidth")==width
                page.locator("#apiPanel summary").click()
                page.fill("#key","a"*32);page.click("#api")
                page.wait_for_selector("text=Neon Horizon • official fixture")
                assert page.input_value("#key")=="" and page.evaluate("localStorage.length")==0
                page.locator("#table button").click();page.wait_for_selector("text=First light")
                assert "1 / 2" in page.inner_text("#achStatus")
                page.click("#disconnect");page.wait_for_selector("text=Moonlit Valley")
                assert page.locator("#achPanel").is_hidden()
                assert not errors,errors
                assert not external,external
                page.on("dialog",lambda d:d.accept())
                page.click("#stop");page.wait_for_selector("text=Студия остановлена.")
                browser.close()
        finally:
            server.shutdown();thread.join(2);server.server_close()
    print("PASS local import, known/unknown playtime, search/sort/export, auto-refresh, mock official API + achievements, disconnect, responsive 320/390/1280, no external browser requests")

if __name__=="__main__":
    run()
