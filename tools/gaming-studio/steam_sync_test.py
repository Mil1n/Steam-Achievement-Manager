import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from steam_sync import parse_vdf, local_snapshot, api_snapshot, api_achievements, accounts, SyncError
from steam_studio import make_server

def fixture(root):
    root=Path(root)
    config=root/"userdata/12345/config"
    config.mkdir(parents=True)
    (config/"localconfig.vdf").write_text('''"UserLocalConfigStore" {
      "Software" { "Valve" { "Steam" { "Apps" {
      "101" {"Playtime" "12500" "Playtime2wks" "180" "LastPlayed" "1798567200"}
      "202" {"Playtime" "3000" "Playtime2wks" "90" "LastPlayed" "1798480800"}
      "303" {"Playtime" "600" "LastPlayed" "1798394400"}
      "404" {"Name" "Solar Frontier" "LastPlayed" "1798308000"}
      "505" {"Playtime" "0" "LastPlayed" "0"}
      "bad" {"Playtime" "100"}
      }}}} "Credentials" {"TestSecret" "NEVER_EXPORT_ME"}
    }''',encoding="utf-8")
    (root/"steamapps").mkdir()
    for appid,name in [(101,"Neon Horizon"),(202,"Moonlit Valley"),(303,"Pixel Atlas"),(505,"Silent Garden")]:
        (root/f"steamapps/appmanifest_{appid}.acf").write_text(f'"AppState" {{"appid" "{appid}" "name" "{name}"}}',encoding="utf-8")
    return root

class Tests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.root=fixture(self.temp.name)
    def tearDown(self):
        self.temp.cleanup()
    def test_parser(self):
        self.assertEqual(parse_vdf(r'"Name" "A\"B" "path" "C:\\Games"'),{"name":'A"B',"path":r"C:\Games"})
        for value in ['"bad', '"a" {', '}', '"x"']:
            with self.assertRaises(SyncError):
                parse_vdf(value)
    def test_local(self):
        self.assertEqual(accounts(self.root),["12345"])
        path=self.root/"userdata/12345/config/localconfig.vdf"
        before=path.read_bytes()
        data=local_snapshot(self.root,"12345")
        self.assertEqual(path.read_bytes(),before)
        self.assertEqual(len(data["rows"]),5)
        r={x["id"]:x for x in data["rows"]}
        self.assertEqual((r[101]["name"],r[101]["minutes"],r[101]["recent"]),("Neon Horizon",12500,180))
        self.assertIsNone(r[404]["minutes"])
        self.assertIsNone(r[303]["recent"])
        self.assertEqual(r[505]["minutes"],0)
        self.assertNotIn("NEVER_EXPORT_ME",json.dumps(data))
        with self.assertRaises(SyncError):
            local_snapshot(self.root,"../")
    def test_account_separation(self):
        conf=self.root/"userdata/67890/config"
        conf.mkdir(parents=True)
        (conf/"localconfig.vdf").write_text('"UserLocalConfigStore" {"Software" {"Valve" {"Steam" {"Apps" {"101" {"Playtime" "2"}}}}}}')
        self.assertEqual(accounts(self.root),["12345","67890"])
        other=local_snapshot(self.root,"67890")
        self.assertEqual(len(other["rows"]),1)
        self.assertEqual(other["rows"][0]["minutes"],2)
        self.assertEqual(local_snapshot(self.root,"12345")["rows"][0]["minutes"],12500)
    def test_other_library(self):
        folder=self.root/"other"
        (folder/"steamapps").mkdir(parents=True)
        (folder/"steamapps/appmanifest_404.acf").write_text('"AppState" {"appid" "404" "name" "Other drive"}')
        (self.root/"steamapps/libraryfolders.vdf").write_text('"libraryfolders" {"1" {"path" '+json.dumps(str(folder))+'}}')
        row=next(x for x in local_snapshot(self.root,"12345")["rows"] if x["id"]==404)
        self.assertEqual(row["name"],"Other drive")
    def test_api(self):
        def fake(method,key,account,**params):
            self.assertEqual(account,"12345")
            self.assertEqual(key,"fake")
            if method.startswith("IPlayer"):
                self.assertEqual(params,{"include_appinfo":1,"include_played_free_games":1})
                return {"response":{"games":[{"appid":101,"name":"Full title","playtime_forever":15000,"playtime_2weeks":200}]}}
            self.assertEqual(params["appid"],101)
            return {"playerstats":{"success":True,"achievements":[{"name":"First","achieved":1,"unlocktime":1798567200},{"apiname":"Second","achieved":0}]}}
        d=api_snapshot(self.root,"12345","fake",fake)
        self.assertEqual(d["rows"][0]["minutes"],15000)
        self.assertEqual(d["rows"][0]["name"],"Full title")
        self.assertEqual(api_achievements(self.root,"12345","fake",101,fake)["rows"][0]["earned"],True)
        with self.assertRaises(SyncError):
            api_snapshot(self.root,"12345","fake",lambda *a,**k:{"response":{}})
        with self.assertRaises(SyncError):
            api_snapshot(self.root,"99999","fake",fake)
    def test_http(self):
        server,url=make_server(self.root,Path(__file__).parent)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        base=url.rsplit("/",1)[0]+"/";origin=url.split("/",3)[0]+"//"+url.split("/",3)[2]
        try:
            self.assertEqual(urlopen(url).status,200)
            def post(route,body,host_origin=origin):
                return urlopen(Request(base+route,data=json.dumps(body).encode(),headers={"Content-Type":"application/json","Origin":host_origin}),timeout=3)
            self.assertEqual(json.load(post("accounts",{}))["accounts"],["12345"])
            self.assertEqual(len(json.load(post("local",{"account":"12345"}))["rows"]),5)
            for route,body,ori in [("local",{"account":"12345"},"https://evil.example"),("local",{"account":"12345"},"null"),("../local",{} ,origin)]:
                with self.assertRaises(HTTPError):post(route,body,ori)
            with self.assertRaises(HTTPError):urlopen(origin+"/steam.html")
            with self.assertRaises(HTTPError):urlopen(Request(url,headers={"Host":"evil.example"}))
            with self.assertRaises(HTTPError):post("local",{"account":"../"})
        finally:
            server.shutdown();thread.join(2);server.server_close()
if __name__=="__main__":
    unittest.main()
