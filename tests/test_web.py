"""Single-service deployment: API under /api, Angular app at /, demo seeding and limits."""
import io

import pytest
from fastapi.testclient import TestClient

from app import web
from app.main import create_app

from test_api import INV_CSV, PAY_CSV, files


@pytest.fixture
def static_dir(tmp_path):
    d = tmp_path / "static"
    d.mkdir()
    (d / "index.html").write_text("<html><body>app shell</body></html>")
    (d / "main-abc.js").write_text("console.log('hi')")
    return d


@pytest.fixture
def client(engine, static_dir):
    return TestClient(web.create_web_app(engine, static_dir=str(static_dir)))


def test_api_is_served_under_api_prefix(client):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/api/summary").status_code == 200


def test_api_root_redirects_to_docs_under_the_prefix(client):
    res = client.get("/api/", follow_redirects=False)
    assert res.status_code in (302, 307)
    assert res.headers["location"] == "/api/docs"
    assert client.get("/api/docs").status_code == 200


def test_spa_serves_index_and_assets(client):
    assert "app shell" in client.get("/").text
    assert "console.log" in client.get("/main-abc.js").text


@pytest.mark.parametrize("route", ["/review", "/exceptions", "/summary", "/upload"])
def test_angular_routes_fall_back_to_index_html(client, route):
    # These names are also API endpoints; at the top level they must be the Angular app.
    res = client.get(route)
    assert res.status_code == 200
    assert "app shell" in res.text


def test_missing_static_dir_still_serves_the_api(engine, tmp_path):
    c = TestClient(web.create_web_app(engine, static_dir=str(tmp_path / "nope")))
    assert c.get("/api/health").status_code == 200
    assert c.get("/review").status_code == 404


def test_seed_only_fills_an_empty_database(engine):
    assert web.seed_demo(engine, 500) is True
    api = TestClient(create_app(engine))
    first = api.get("/summary").json()
    assert first["invoices"] == 500 and first["exceptions"] > 0
    assert web.seed_demo(engine, 500) is False          # second start keeps existing data


def test_demo_seed_env_seeds_on_startup(engine, static_dir, monkeypatch):
    monkeypatch.setenv("DEMO_SEED", "500")
    c = TestClient(web.create_web_app(engine, static_dir=str(static_dir)))
    assert c.get("/api/summary").json()["invoices"] == 500


def test_cors_origins_come_from_the_environment(engine, monkeypatch):
    monkeypatch.setenv("CORS_ORIGINS", "https://demo.example.com, http://localhost:4200")
    c = TestClient(create_app(engine))
    ok = c.options("/summary", headers={"Origin": "https://demo.example.com", "Access-Control-Request-Method": "GET"})
    assert ok.headers.get("access-control-allow-origin") == "https://demo.example.com"
    bad = c.options("/summary", headers={"Origin": "https://evil.example.com", "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in bad.headers


def test_generate_is_capped_by_max_generate(engine, monkeypatch):
    monkeypatch.setenv("MAX_GENERATE", "1000")
    c = TestClient(create_app(engine))
    res = c.post("/data/generate", params={"n": 5000})
    assert res.status_code == 422 and "exceed 1000" in res.json()["detail"]
    assert c.post("/data/generate", params={"n": 500}).status_code == 200


def test_upload_is_capped_by_max_upload_mb(engine, monkeypatch):
    monkeypatch.setenv("MAX_UPLOAD_MB", "0.0001")        # ~100 bytes
    c = TestClient(create_app(engine))
    big = INV_CSV + ("INV-2,V0001,C0001,2026-01-01,2026-01-31,INR,100,18,118\n" * 5)
    res = c.post("/data/upload", files=files(inv=big))
    assert res.status_code == 413
    monkeypatch.setenv("MAX_UPLOAD_MB", "5")
    assert c.post("/data/upload", files=files(inv=INV_CSV, pay=PAY_CSV)).status_code != 413
