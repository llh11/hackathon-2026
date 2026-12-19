import tempfile
import unittest
from pathlib import Path

from flask import Blueprint, Flask

from research_collab import register_routes


class ResearchWorkspaceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="yanxu-workspace-test-")
        app = Flask(__name__)
        parent = Blueprint("research_test", __name__)
        register_routes(parent, Path(self.temp.name))
        app.register_blueprint(parent)
        self.app = app.test_client()

    def tearDown(self):
        self.temp.cleanup()

    def post(self, path, payload=None):
        return self.app.post(path, json=payload or {})

    def register(self, username):
        response = self.post("/api/workspace/register", {
            "username": username,
            "password": "local-test-password-2026",
        })
        self.assertEqual(response.status_code, 200, response.get_json())
        return response.get_json()

    def login(self, username):
        response = self.post("/api/workspace/login", {
            "username": username,
            "password": "local-test-password-2026",
        })
        self.assertEqual(response.status_code, 200, response.get_json())
        return response.get_json()

    def test_team_paper_section_review_and_access_control(self):
        owner = self.register("owner")
        team = self.post("/api/workspace/teams", {"name": "研究团队"}).get_json()["team"]

        self.app.post("/api/workspace/logout", json={})
        member = self.register("member")
        joined = self.post("/api/workspace/teams/join", {"invite_code": team["invite_code"]})
        self.assertEqual(joined.status_code, 200, joined.get_json())

        self.app.post("/api/workspace/logout", json={})
        self.register("outsider")
        denied = self.app.get(f"/api/workspace/teams/{team['id']}/papers")
        self.assertEqual(denied.status_code, 403)
        self.app.post("/api/workspace/logout", json={})

        self.login("owner")
        created = self.post(f"/api/workspace/teams/{team['id']}/papers", {
            "title": "可复核的研究项目", "goal": "验证工作区协作流程", "template": "实验报告",
        })
        self.assertEqual(created.status_code, 200, created.get_json())
        paper_id = created.get_json()["paper_id"]
        detail = self.app.get(f"/api/workspace/papers/{paper_id}").get_json()
        self.assertEqual(len(detail["sections"]), 5)
        section_id = detail["sections"][0]["id"]

        assignment = self.post(f"/api/workspace/sections/{section_id}/assign", {
            "owner_id": member["user"]["id"], "reviewer_id": owner["user"]["id"],
        })
        self.assertEqual(assignment.status_code, 200, assignment.get_json())
        task = self.post(f"/api/workspace/teams/{team['id']}/tasks", {
            "title": "复核章节", "paper_id": paper_id, "section_id": section_id,
        })
        self.assertEqual(task.status_code, 200, task.get_json())
        invalid_task = self.post(f"/api/workspace/teams/{team['id']}/tasks", {
            "title": "错误关联", "paper_id": paper_id, "section_id": section_id + 1000,
        })
        self.assertEqual(invalid_task.status_code, 400)

        self.app.post("/api/workspace/logout", json={})
        self.login("member")
        member_assignment = self.post(f"/api/workspace/sections/{section_id}/assign", {
            "owner_id": member["user"]["id"], "reviewer_id": None,
        })
        self.assertEqual(member_assignment.status_code, 403)
        self.assertEqual(self.post(f"/api/workspace/sections/{section_id}/lock").status_code, 200)
        saved = self.post(f"/api/workspace/sections/{section_id}/save", {
            "content": "方法与复现步骤。", "base_revision": 0, "note": "初稿",
        })
        self.assertEqual(saved.status_code, 200, saved.get_json())
        stale = self.post(f"/api/workspace/sections/{section_id}/save", {
            "content": "覆盖旧版。", "base_revision": 0,
        })
        self.assertEqual(stale.status_code, 409)
        self.assertEqual(self.post(f"/api/workspace/sections/{section_id}/submit").status_code, 200)

        self.app.post("/api/workspace/logout", json={})
        self.login("owner")
        reviewed = self.post(f"/api/workspace/sections/{section_id}/review", {"decision": "approve"})
        self.assertEqual(reviewed.status_code, 200, reviewed.get_json())
        updated_task = self.post(f"/api/workspace/tasks/{task.get_json()['task_id']}", {"status": "done"})
        self.assertEqual(updated_task.status_code, 200)
        final = self.app.get(f"/api/workspace/sections/{section_id}").get_json()
        self.assertEqual(final["section"]["status"], "done")
        self.assertEqual(len(final["revisions"]), 1)

    def test_registration_rejects_short_password(self):
        response = self.post("/api/workspace/register", {"username": "valid", "password": "short"})
        self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
