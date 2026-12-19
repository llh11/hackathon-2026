"""Independent project, paper, task and section collaboration for Yanxu.

The collaboration rules follow TeamAgent's research workflow: one section owner,
short edit leases, revision checked saves, review states and a durable activity log.
Data and accounts are stored in the research workspace sandbox, separate from TeamAgent.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

from flask import Blueprint, jsonify, make_response, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer


def register_routes(parent: Blueprint, data_dir: Path) -> None:
    api = Blueprint("research_workspace", __name__, url_prefix="/api/workspace")
    database = Path(os.environ.get("RESEARCH_WORKSPACE_DB", str(data_dir / "research-workspace.sqlite3")))
    database.parent.mkdir(parents=True, exist_ok=True)
    secret_file = data_dir / "research-workspace-session.key"
    if not secret_file.exists():
        try:
            fd = os.open(secret_file, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as stream:
                stream.write(secrets.token_urlsafe(48))
        except FileExistsError:
            pass
    secret = secret_file.read_text(encoding="utf-8").strip()
    signer = URLSafeTimedSerializer(secret, salt="yanxu-workspace-session-v1")

    schema = """
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
      created_at REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, invite_code TEXT NOT NULL UNIQUE,
      created_by INTEGER NOT NULL REFERENCES users(id), created_at REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS team_members (
      team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member', joined_at REAL NOT NULL,
      PRIMARY KEY(team_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS papers (
      id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      title TEXT NOT NULL, goal TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active',
      created_by INTEGER NOT NULL REFERENCES users(id), created_at REAL NOT NULL, updated_at REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS paper_sections (
      id INTEGER PRIMARY KEY, paper_id INTEGER NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
      title TEXT NOT NULL, owner_id INTEGER NOT NULL REFERENCES users(id),
      reviewer_id INTEGER REFERENCES users(id), content TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo', revision INTEGER NOT NULL DEFAULT 0,
      lock_by INTEGER REFERENCES users(id), lock_until REAL NOT NULL DEFAULT 0,
      updated_at REAL NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS paper_revisions (
      id INTEGER PRIMARY KEY, section_id INTEGER NOT NULL REFERENCES paper_sections(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL, content TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
      actor_id INTEGER NOT NULL REFERENCES users(id), created_at REAL NOT NULL,
      UNIQUE(section_id, revision)
    );
    CREATE TABLE IF NOT EXISTS paper_comments (
      id INTEGER PRIMARY KEY, section_id INTEGER NOT NULL REFERENCES paper_sections(id) ON DELETE CASCADE,
      quote TEXT NOT NULL DEFAULT '', body TEXT NOT NULL, author_id INTEGER NOT NULL REFERENCES users(id),
      resolved INTEGER NOT NULL DEFAULT 0, created_at REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS research_tasks (
      id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      paper_id INTEGER REFERENCES papers(id) ON DELETE CASCADE,
      section_id INTEGER REFERENCES paper_sections(id) ON DELETE SET NULL,
      title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'todo',
      assignee_id INTEGER REFERENCES users(id), created_by INTEGER NOT NULL REFERENCES users(id),
      due_at TEXT NOT NULL DEFAULT '', created_at REAL NOT NULL, updated_at REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id), action TEXT NOT NULL,
      target_type TEXT NOT NULL, target_id INTEGER NOT NULL, detail TEXT NOT NULL DEFAULT '',
      created_at REAL NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_papers_team ON papers(team_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sections_paper ON paper_sections(paper_id, sort_order, id);
    CREATE INDEX IF NOT EXISTS idx_tasks_team ON research_tasks(team_id, status, due_at);
    """

    @contextmanager
    def connect():
        db = sqlite3.connect(database, timeout=10)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        db.execute("PRAGMA busy_timeout=10000")
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    with connect() as db:
        db.executescript(schema)
        db.execute("PRAGMA journal_mode=WAL")
    try:
        database.chmod(0o600)
    except OSError:
        pass

    def error(message: str, status: int = 400):
        return jsonify(ok=False, error=message), status

    def now() -> float:
        return time.time()

    def user_view(row: sqlite3.Row) -> dict:
        return {"id": row["id"], "username": row["username"]}

    def current_user(db: sqlite3.Connection):
        raw = request.cookies.get("research_session", "")
        if not raw:
            return None
        try:
            uid = signer.loads(raw, max_age=60 * 60 * 24 * 14)
        except (BadSignature, SignatureExpired):
            return None
        return db.execute("SELECT id,username FROM users WHERE id=?", (uid,)).fetchone()

    def team_member(db: sqlite3.Connection, team_id: int, uid: int) -> bool:
        return db.execute("SELECT 1 FROM team_members WHERE team_id=? AND user_id=?", (team_id, uid)).fetchone() is not None

    def team_owner(db: sqlite3.Connection, team_id: int, uid: int) -> bool:
        return db.execute("SELECT 1 FROM team_members WHERE team_id=? AND user_id=? AND role='owner'", (team_id, uid)).fetchone() is not None

    def paper_access(db: sqlite3.Connection, paper_id: int, uid: int):
        row = db.execute("SELECT * FROM papers WHERE id=?", (paper_id,)).fetchone()
        if row is None or not team_member(db, row["team_id"], uid):
            return None
        return row

    def section_access(db: sqlite3.Connection, section_id: int, uid: int):
        row = db.execute("SELECT * FROM paper_sections WHERE id=?", (section_id,)).fetchone()
        if row is None:
            return None
        return row if paper_access(db, row["paper_id"], uid) else None

    def log(db: sqlite3.Connection, team_id: int, uid: int, action: str, kind: str, ident: int, detail: str = "") -> None:
        db.execute("INSERT INTO activity_log(team_id,user_id,action,target_type,target_id,detail,created_at) VALUES(?,?,?,?,?,?,?)",
                   (team_id, uid, action, kind, ident, detail[:500], now()))

    def require_user(db: sqlite3.Connection):
        user = current_user(db)
        return (user, None) if user else (None, error("请先登录研序工作区。", 401))

    def password_hash(password: str) -> str:
        salt = secrets.token_bytes(16)
        digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 310_000)
        return "pbkdf2_sha256$310000$%s$%s" % (salt.hex(), digest.hex())

    def verify_password(password: str, encoded: str) -> bool:
        try:
            method, rounds, salt_hex, digest_hex = encoded.split("$")
            if method != "pbkdf2_sha256":
                return False
            actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), int(rounds)).hex()
            return hmac.compare_digest(actual, digest_hex)
        except (ValueError, TypeError):
            return False

    def session_response(payload: dict, uid: int):
        response = make_response(jsonify(ok=True, **payload))
        secure = request.is_secure or request.headers.get("X-Forwarded-Proto", "").lower() == "https"
        response.set_cookie("research_session", signer.dumps(uid), max_age=60 * 60 * 24 * 14,
                            secure=secure, httponly=True, samesite="Lax", path="/")
        return response

    @api.get("/me")
    def me():
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            teams = db.execute("""SELECT t.id,t.name,t.invite_code,m.role FROM teams t
                JOIN team_members m ON m.team_id=t.id WHERE m.user_id=? ORDER BY t.id""", (user["id"],)).fetchall()
            return jsonify(ok=True, user=user_view(user), teams=[dict(r) for r in teams])

    @api.post("/register")
    def register():
        body = request.get_json(silent=True) or {}
        username = str(body.get("username") or "").strip()
        password = str(body.get("password") or "")
        if not 2 <= len(username) <= 48 or not re.fullmatch(r"[\w\-\u4e00-\u9fff]+", username, re.UNICODE):
            return error("用户名需为 2–48 个中英文字符、数字、下划线或连字符。")
        if len(password) < 10 or len(password) > 128:
            return error("密码长度需为 10–128 个字符。")
        with connect() as db:
            try:
                cur = db.execute("INSERT INTO users(username,password_hash,created_at) VALUES(?,?,?)",
                                 (username, password_hash(password), now()))
                uid = cur.lastrowid
                invite = secrets.token_urlsafe(9).replace("-", "").replace("_", "")[:12].upper()
                team = db.execute("INSERT INTO teams(name,invite_code,created_by,created_at) VALUES(?,?,?,?)",
                                  (f"{username} 的个人空间", invite, uid, now())).lastrowid
                db.execute("INSERT INTO team_members(team_id,user_id,role,joined_at) VALUES(?,?,'owner',?)", (team, uid, now()))
                log(db, team, uid, "创建个人空间", "team", team)
                return session_response({"user": {"id": uid, "username": username},
                                         "teams": [{"id": team, "name": f"{username} 的个人空间", "invite_code": invite, "role": "owner"}]}, uid)
            except sqlite3.IntegrityError:
                return error("这个用户名已被使用。", 409)

    @api.post("/login")
    def login():
        body = request.get_json(silent=True) or {}
        username = str(body.get("username") or "").strip()
        password = str(body.get("password") or "")
        with connect() as db:
            user = db.execute("SELECT id,username,password_hash FROM users WHERE username=?", (username,)).fetchone()
            if user is None or not verify_password(password, user["password_hash"]):
                return error("用户名或密码不正确。", 401)
            teams = db.execute("""SELECT t.id,t.name,t.invite_code,m.role FROM teams t JOIN team_members m
                ON m.team_id=t.id WHERE m.user_id=? ORDER BY t.id""", (user["id"],)).fetchall()
            return session_response({"user": user_view(user), "teams": [dict(r) for r in teams]}, user["id"])

    @api.post("/logout")
    def logout():
        response = make_response(jsonify(ok=True))
        response.delete_cookie("research_session", path="/")
        return response

    @api.get("/teams")
    def teams_list():
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            rows = db.execute("""SELECT t.id,t.name,t.invite_code,m.role FROM teams t JOIN team_members m
                ON m.team_id=t.id WHERE m.user_id=? ORDER BY t.id""", (user["id"],)).fetchall()
            return jsonify(ok=True, teams=[dict(r) for r in rows])

    @api.post("/teams")
    def team_create():
        body = request.get_json(silent=True) or {}
        name = str(body.get("name") or "").strip()[:100]
        if not name:
            return error("请填写团队名称。")
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            invite = secrets.token_urlsafe(9).replace("-", "").replace("_", "")[:12].upper()
            cur = db.execute("INSERT INTO teams(name,invite_code,created_by,created_at) VALUES(?,?,?,?)",
                             (name, invite, user["id"], now()))
            team_id = cur.lastrowid
            db.execute("INSERT INTO team_members(team_id,user_id,role,joined_at) VALUES(?,?,'owner',?)", (team_id, user["id"], now()))
            log(db, team_id, user["id"], "创建团队", "team", team_id, name)
            return jsonify(ok=True, team={"id": team_id, "name": name, "invite_code": invite, "role": "owner"})

    @api.post("/teams/join")
    def team_join():
        code = str((request.get_json(silent=True) or {}).get("invite_code") or "").strip().upper()
        if not code:
            return error("请填写团队邀请码。")
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            team = db.execute("SELECT id,name,invite_code FROM teams WHERE invite_code=?", (code,)).fetchone()
            if team is None:
                return error("没有找到这个邀请码对应的团队。", 404)
            db.execute("INSERT OR IGNORE INTO team_members(team_id,user_id,role,joined_at) VALUES(?,?,'member',?)", (team["id"], user["id"], now()))
            log(db, team["id"], user["id"], "加入团队", "team", team["id"])
            return jsonify(ok=True, team={**dict(team), "role": "member"})

    @api.get("/teams/<int:team_id>/members")
    def members_list(team_id: int):
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            if not team_member(db, team_id, user["id"]):
                return error("你没有访问此团队的权限。", 403)
            rows = db.execute("""SELECT u.id,u.username,m.role,m.joined_at FROM team_members m
                JOIN users u ON u.id=m.user_id WHERE m.team_id=? ORDER BY m.joined_at""", (team_id,)).fetchall()
            return jsonify(ok=True, members=[dict(r) for r in rows])

    @api.get("/teams/<int:team_id>/papers")
    def papers_list(team_id: int):
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            if not team_member(db, team_id, user["id"]):
                return error("你没有访问此团队的权限。", 403)
            rows = db.execute("""SELECT p.*,u.username AS creator,
                (SELECT COUNT(*) FROM paper_sections s WHERE s.paper_id=p.id) AS section_count,
                (SELECT COUNT(*) FROM research_tasks t WHERE t.paper_id=p.id AND t.status!='done') AS open_tasks
                FROM papers p JOIN users u ON u.id=p.created_by WHERE p.team_id=? ORDER BY p.updated_at DESC""", (team_id,)).fetchall()
            return jsonify(ok=True, papers=[dict(r) for r in rows])

    @api.post("/teams/<int:team_id>/papers")
    def paper_create(team_id: int):
        body = request.get_json(silent=True) or {}
        title = str(body.get("title") or "").strip()[:200]
        if not title:
            return error("请填写论文或研究项目名称。")
        templates = {
            "论文": ["摘要", "引言", "相关工作", "研究方法", "实验设计", "结果与讨论", "结论"],
            "开题报告": ["研究背景", "研究问题", "文献综述", "研究目标", "研究方法", "进度安排"],
            "文献综述": ["研究范围", "检索方法", "主题分类", "证据综合", "研究空白", "结论"],
            "实验报告": ["研究问题", "材料与方法", "实验设置", "结果", "局限与复现说明"],
        }
        template_name = str(body.get("template") or "论文")
        sections = templates.get(template_name, templates["论文"])
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            if not team_member(db, team_id, user["id"]):
                return error("你没有访问此团队的权限。", 403)
            stamp = now()
            cur = db.execute("INSERT INTO papers(team_id,title,goal,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?)",
                             (team_id, title, str(body.get("goal") or "")[:6000], user["id"], stamp, stamp))
            paper_id = cur.lastrowid
            for order, section_title in enumerate(sections, 1):
                db.execute("INSERT INTO paper_sections(paper_id,title,owner_id,reviewer_id,updated_at,sort_order) VALUES(?,?,?,?,?,?)",
                           (paper_id, section_title, user["id"], None, stamp, order * 10))
            log(db, team_id, user["id"], "创建研究项目", "paper", paper_id, title)
            return jsonify(ok=True, paper_id=paper_id, sections=sections)

    @api.get("/papers/<int:paper_id>")
    def paper_detail(paper_id: int):
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            paper = paper_access(db, paper_id, user["id"])
            if paper is None:
                return error("研究项目不存在或你没有访问权限。", 404)
            sections = db.execute("""SELECT s.id,s.title,s.owner_id,u.username AS owner,s.reviewer_id,
                r.username AS reviewer,s.status,s.revision,s.lock_until,s.updated_at
                FROM paper_sections s JOIN users u ON u.id=s.owner_id LEFT JOIN users r ON r.id=s.reviewer_id
                WHERE s.paper_id=? ORDER BY s.sort_order,s.id""", (paper_id,)).fetchall()
            refs = db.execute("""SELECT * FROM activity_log WHERE team_id=? AND (
                (target_type='paper' AND target_id=?) OR
                (target_type='section' AND target_id IN (SELECT id FROM paper_sections WHERE paper_id=?)) OR
                (target_type='task' AND target_id IN (SELECT id FROM research_tasks WHERE paper_id=?))
                ) ORDER BY id DESC LIMIT 50""", (paper["team_id"], paper_id, paper_id, paper_id)).fetchall()
            tasks = db.execute("""SELECT t.*,u.username AS assignee FROM research_tasks t LEFT JOIN users u ON u.id=t.assignee_id
                WHERE t.paper_id=? ORDER BY t.due_at,t.id""", (paper_id,)).fetchall()
            return jsonify(ok=True, paper=dict(paper), sections=[dict(r) for r in sections], tasks=[dict(r) for r in tasks], activity=[dict(r) for r in refs])

    @api.get("/sections/<int:section_id>")
    def section_detail(section_id: int):
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            section = section_access(db, section_id, user["id"])
            if section is None:
                return error("章节不存在或你没有访问权限。", 404)
            comments = db.execute("""SELECT c.*,u.username FROM paper_comments c JOIN users u ON u.id=c.author_id
                WHERE c.section_id=? ORDER BY c.id DESC""", (section_id,)).fetchall()
            revisions = db.execute("""SELECT r.revision,r.note,r.actor_id,u.username,r.created_at FROM paper_revisions r
                JOIN users u ON u.id=r.actor_id WHERE r.section_id=? ORDER BY r.revision DESC LIMIT 20""", (section_id,)).fetchall()
            return jsonify(ok=True, section=dict(section), comments=[dict(r) for r in comments], revisions=[dict(r) for r in revisions], me=user["id"])

    @api.get("/sections/<int:section_id>/revisions/<int:revision>")
    def section_revision(section_id: int, revision: int):
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            section = section_access(db, section_id, user["id"])
            if section is None:
                return error("章节不存在或你没有访问权限。", 404)
            row = db.execute("SELECT revision,content,note,actor_id,created_at FROM paper_revisions WHERE section_id=? AND revision=?",
                             (section_id, revision)).fetchone()
            if row is None:
                return error("没有找到这个修订版本。", 404)
            return jsonify(ok=True, revision=dict(row))

    @api.post("/sections/<int:section_id>/lock")
    def section_lock(section_id: int):
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            section = section_access(db, section_id, user["id"])
            if section is None:
                return error("章节不存在或你没有访问权限。", 404)
            if section["owner_id"] != user["id"]:
                return error("只有章节负责人可以获取编辑权。请向负责人提交批注或申请调整分工。", 403)
            stamp = now()
            if section["lock_by"] and section["lock_until"] > stamp and section["lock_by"] != user["id"]:
                holder = db.execute("SELECT username FROM users WHERE id=?", (section["lock_by"],)).fetchone()
                return error(f"此章节正在由 {holder['username'] if holder else '其他成员'} 编辑，请稍后再试。", 409)
            db.execute("UPDATE paper_sections SET lock_by=?,lock_until=? WHERE id=?", (user["id"], stamp + 120, section_id))
            return jsonify(ok=True, expires_at=stamp + 120)

    @api.post("/sections/<int:section_id>/save")
    def section_save(section_id: int):
        body = request.get_json(silent=True) or {}
        content = str(body.get("content") or "")
        if len(content) > 200_000:
            return error("章节内容超过 200,000 个字符。", 413)
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            section = section_access(db, section_id, user["id"])
            if section is None:
                return error("章节不存在或你没有访问权限。", 404)
            if section["owner_id"] != user["id"]:
                return error("只有章节负责人可以保存此章节。", 403)
            if section["lock_by"] != user["id"] or section["lock_until"] <= now():
                return error("编辑锁已失效。请重新取得编辑锁后再保存。", 409)
            if int(body.get("base_revision", -1)) != section["revision"]:
                return error("章节已被其他成员更新。请刷新并核对新版本。", 409)
            revision = section["revision"] + 1
            stamp = now()
            db.execute("UPDATE paper_sections SET content=?,revision=?,status='writing',updated_at=?,lock_until=? WHERE id=?",
                       (content, revision, stamp, stamp + 120, section_id))
            db.execute("INSERT INTO paper_revisions(section_id,revision,content,note,actor_id,created_at) VALUES(?,?,?,?,?,?)",
                       (section_id, revision, content, str(body.get("note") or "")[:500], user["id"], stamp))
            paper = db.execute("SELECT paper_id FROM paper_sections WHERE id=?", (section_id,)).fetchone()
            paper_row = db.execute("SELECT team_id FROM papers WHERE id=?", (paper["paper_id"],)).fetchone()
            log(db, paper_row["team_id"], user["id"], "保存章节", "section", section_id, f"版本 {revision}")
            return jsonify(ok=True, revision=revision, updated_at=stamp)

    @api.post("/sections/<int:section_id>/comments")
    def section_comment(section_id: int):
        body = request.get_json(silent=True) or {}
        text = str(body.get("body") or "").strip()
        if not text:
            return error("请填写批注内容。")
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            section = section_access(db, section_id, user["id"])
            if section is None:
                return error("章节不存在或你没有访问权限。", 404)
            db.execute("INSERT INTO paper_comments(section_id,quote,body,author_id,created_at) VALUES(?,?,?,?,?)",
                       (section_id, str(body.get("quote") or "")[:2000], text[:5000], user["id"], now()))
            paper = db.execute("SELECT p.team_id FROM papers p JOIN paper_sections s ON s.paper_id=p.id WHERE s.id=?", (section_id,)).fetchone()
            log(db, paper["team_id"], user["id"], "添加章节批注", "section", section_id)
            return jsonify(ok=True)

    @api.post("/sections/<int:section_id>/submit")
    def section_submit(section_id: int):
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            section = section_access(db, section_id, user["id"])
            if section is None or section["owner_id"] != user["id"]:
                return error("只有章节负责人可以提交审核。", 403)
            if not section["content"].strip():
                return error("请先保存章节内容，再提交审核。", 409)
            db.execute("UPDATE paper_sections SET status='review',lock_by=NULL,lock_until=0 WHERE id=?", (section_id,))
            paper = db.execute("SELECT p.team_id FROM papers p JOIN paper_sections s ON s.paper_id=p.id WHERE s.id=?", (section_id,)).fetchone()
            log(db, paper["team_id"], user["id"], "提交章节审核", "section", section_id)
            return jsonify(ok=True)

    @api.post("/sections/<int:section_id>/assign")
    def section_assign(section_id: int):
        body = request.get_json(silent=True) or {}
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            section = section_access(db, section_id, user["id"])
            if section is None:
                return error("章节不存在或你没有访问权限。", 404)
            paper = db.execute("SELECT team_id FROM papers WHERE id=?", (section["paper_id"],)).fetchone()
            team_id = paper["team_id"]
            if not team_owner(db, team_id, user["id"]):
                return error("只有团队负责人可以调整章节分工。", 403)
            try:
                owner_id = int(body.get("owner_id") or section["owner_id"])
                reviewer_id = int(body["reviewer_id"]) if body.get("reviewer_id") else None
            except (TypeError, ValueError):
                return error("章节负责人或审核人编号无效。")
            if not team_member(db, team_id, owner_id) or (reviewer_id is not None and not team_member(db, team_id, reviewer_id)):
                return error("章节负责人和审核人都必须是当前团队成员。")
            if reviewer_id == owner_id:
                return error("章节负责人和审核人需要由不同成员担任。")
            db.execute("UPDATE paper_sections SET owner_id=?,reviewer_id=? WHERE id=?", (owner_id, reviewer_id, section_id))
            log(db, team_id, user["id"], "调整章节分工", "section", section_id)
            return jsonify(ok=True)

    @api.post("/sections/<int:section_id>/review")
    def section_review(section_id: int):
        body = request.get_json(silent=True) or {}
        decision = body.get("decision")
        if decision not in ("approve", "revise"):
            return error("审核决定应为 approve 或 revise。")
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            section = section_access(db, section_id, user["id"])
            if section is None or section["status"] != "review":
                return error("当前章节不在待审核状态。", 409)
            if section["owner_id"] == user["id"]:
                return error("章节负责人不能审核自己的章节。", 403)
            if section["reviewer_id"] and section["reviewer_id"] != user["id"]:
                return error("此章节已指定其他审核人。", 403)
            state = "done" if decision == "approve" else "rework"
            db.execute("UPDATE paper_sections SET status=? WHERE id=?", (state, section_id))
            if decision == "revise" and str(body.get("comment") or "").strip():
                db.execute("INSERT INTO paper_comments(section_id,body,author_id,created_at) VALUES(?,?,?,?)",
                           (section_id, str(body["comment"])[:5000], user["id"], now()))
            paper = db.execute("SELECT p.team_id FROM papers p JOIN paper_sections s ON s.paper_id=p.id WHERE s.id=?", (section_id,)).fetchone()
            log(db, paper["team_id"], user["id"], "审核章节", "section", section_id, state)
            return jsonify(ok=True, status=state)

    @api.post("/teams/<int:team_id>/tasks")
    def task_create(team_id: int):
        body = request.get_json(silent=True) or {}
        title = str(body.get("title") or "").strip()[:200]
        if not title:
            return error("请填写任务名称。")
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            if not team_member(db, team_id, user["id"]):
                return error("你没有访问此团队的权限。", 403)
            try:
                assignee = int(body.get("assignee_id") or user["id"])
            except (TypeError, ValueError):
                return error("请选择当前团队中的任务负责人。")
            if not team_member(db, team_id, assignee):
                return error("负责人不属于此团队。")
            try:
                paper_id = int(body["paper_id"]) if body.get("paper_id") else None
                section_id = int(body["section_id"]) if body.get("section_id") else None
            except (TypeError, ValueError):
                return error("研究项目或章节编号无效。")
            if paper_id is not None:
                paper = paper_access(db, paper_id, user["id"])
                if paper is None or paper["team_id"] != team_id:
                    return error("研究项目不存在或你没有访问权限。", 404)
            if section_id is not None:
                section = db.execute("SELECT paper_id FROM paper_sections WHERE id=?", (section_id,)).fetchone()
                if section is None or paper_id is None or section["paper_id"] != paper_id:
                    return error("所选章节不属于当前研究项目。")
            stamp = now()
            cur = db.execute("""INSERT INTO research_tasks(team_id,paper_id,section_id,title,description,assignee_id,created_by,due_at,created_at,updated_at)
                VALUES(?,?,?,?,?,?,?,?,?,?)""", (team_id, paper_id, section_id, title,
                str(body.get("description") or "")[:5000], assignee, user["id"], str(body.get("due_at") or "")[:40], stamp, stamp))
            log(db, team_id, user["id"], "创建科研任务", "task", cur.lastrowid, title)
            return jsonify(ok=True, task_id=cur.lastrowid)

    @api.post("/tasks/<int:task_id>")
    def task_update(task_id: int):
        body = request.get_json(silent=True) or {}
        status = body.get("status")
        if status not in ("todo", "doing", "done"):
            return error("任务状态应为 todo、doing 或 done。")
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            task = db.execute("SELECT * FROM research_tasks WHERE id=?", (task_id,)).fetchone()
            if task is None or not team_member(db, task["team_id"], user["id"]):
                return error("任务不存在或你没有访问权限。", 404)
            db.execute("UPDATE research_tasks SET status=?,updated_at=? WHERE id=?", (status, now(), task_id))
            log(db, task["team_id"], user["id"], "更新科研任务", "task", task_id, status)
            return jsonify(ok=True, status=status)

    @api.get("/teams/<int:team_id>/activity")
    def activity_list(team_id: int):
        with connect() as db:
            user, failure = require_user(db)
            if failure:
                return failure
            if not team_member(db, team_id, user["id"]):
                return error("你没有访问此团队的权限。", 403)
            rows = db.execute("""SELECT a.*,u.username FROM activity_log a JOIN users u ON u.id=a.user_id
                WHERE a.team_id=? ORDER BY a.id DESC LIMIT 100""", (team_id,)).fetchall()
            return jsonify(ok=True, activity=[dict(r) for r in rows])

    parent.register_blueprint(api)
