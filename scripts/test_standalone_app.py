import os
import io
import tempfile
import unittest
import zipfile
from pathlib import Path

_sandbox = tempfile.TemporaryDirectory(prefix="yanxu-app-test-")
_root = Path(_sandbox.name)
(_root / "web" / "assets").mkdir(parents=True)
(_root / "web" / "index.html").write_text("<!doctype html><title>研序测试站</title>", encoding="utf-8")
(_root / "web" / "assets" / "fixture.txt").write_text("asset-ok", encoding="utf-8")
os.environ["YANXU_DATA_DIR"] = str(_root / "data")
os.environ["YANXU_RESEARCH_ROOT"] = str(_root)
os.environ["YANXU_WEB_DIST"] = str(_root / "web")


def tearDownModule():
    _sandbox.cleanup()

from research_app import app


class StandaloneAppTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_health_and_legacy_entry(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["service"], "yanxu-research")
        legacy = self.client.get("/app", follow_redirects=False)
        self.assertEqual(legacy.status_code, 302)
        self.assertEqual(legacy.headers["Location"], "/workspace")

    def test_spa_routes_and_assets(self):
        for path in ("/", "/demo", "/workspace", "/tools/curve-digitizer", "/tools/threshold-lab"):
            with self.client.get(path) as response:
                self.assertEqual(response.status_code, 200, path)
                self.assertIn("研序测试站", response.get_data(as_text=True))
        with self.client.get("/assets/fixture.txt") as asset:
            self.assertEqual(asset.status_code, 200)
            self.assertEqual(asset.get_data(as_text=True), "asset-ok")

    def test_research_and_private_workspace_routes(self):
        page = self.client.get("/research-b", follow_redirects=False)
        self.assertEqual(page.status_code, 302)
        self.assertEqual(page.headers["Location"], "/demo")
        script = self.client.get("/s/research-b.js")
        self.assertEqual(script.status_code, 200)
        self.assertIn("function compareNumericRuns", script.get_data(as_text=True))
        self.assertEqual(self.client.get("/api/research-b/status").status_code, 200)
        private = self.client.post("/api/research-b/run/private", json={"text": "test"})
        self.assertEqual(private.status_code, 410)
        unauthenticated = self.client.get("/api/workspace/me")
        self.assertEqual(unauthenticated.status_code, 401)

    def test_plugin_packages_are_owner_only_quarantined_and_path_safe(self):
        client = self.client
        url = "/api/research-b/plugins/upload"

        def archive(filename):
            buffer = io.BytesIO()
            with zipfile.ZipFile(buffer, "w") as package:
                package.writestr(filename, "module content")
            buffer.seek(0)
            return buffer

        denied = client.post(url, data={"file": (archive("plugin.json"), "module.zip")})
        self.assertEqual(denied.status_code, 401)

        registered = client.post("/api/workspace/register", json={
            "username": "plugin-owner", "password": "long-local-test-password",
        })
        self.assertEqual(registered.status_code, 200, registered.get_json())

        accepted = client.post(url, data={"file": (archive("plugin.json"), "module.zip")})
        self.assertEqual(accepted.status_code, 200, accepted.get_json())
        receipt = accepted.get_json()
        self.assertTrue(receipt["pending_review"])
        self.assertEqual(len(receipt["sha256"]), 64)
        self.assertIn("不会安装或运行", receipt["message"])
        inbox = _root / "plugins_zips" / "review_inbox"
        self.assertEqual(len(list(inbox.glob("*.zip"))), 1)

        traversal = client.post(url, data={"file": (archive("../outside.py"), "traversal.zip")})
        self.assertEqual(traversal.status_code, 400)
        self.assertFalse((_root / "outside.py").exists())
        self.assertEqual(len(list(inbox.glob("*.zip"))), 1)


if __name__ == "__main__":
    unittest.main()
