"""Standalone WSGI entry point for the Yanxu research application."""
from flask import Flask, jsonify, redirect, send_from_directory

import research_b_kit


app = Flask("yanxu_research")
app.config["MAX_CONTENT_LENGTH"] = 70 * 1024 * 1024
app.register_blueprint(research_b_kit.bp)


@app.get("/health")
def health():
    return jsonify(ok=True, service="yanxu-research")


@app.get("/app")
def legacy_app_entry():
    return redirect("/workspace", code=302)


@app.get("/<path:path>")
def spa_fallback(path):
    if path.startswith(("api/", "s/")):
        return jsonify(ok=False, error="找不到此接口。"), 404
    dist = research_b_kit.UNIAGENT_DIST
    target = dist / path
    if target.is_file():
        return send_from_directory(str(dist), path)
    index = dist / "index.html"
    if index.is_file():
        return send_from_directory(str(dist), "index.html")
    return jsonify(ok=False, error="找不到此页面。"), 404


@app.after_request
def security_headers(response):
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    return response
