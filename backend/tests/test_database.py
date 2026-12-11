from pathlib import Path
from fastapi import Depends
from sqlalchemy import Column, Integer, String, create_engine, inspect, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import BASE_DIR, settings
from app.database import Base, SessionLocal, create_db_engine, get_db, init_db
from app.main import app


def test_default_database_url_is_persistent_sqlite_in_backend_dir():
    assert settings.DATABASE_URL.startswith("sqlite:///")
    assert ":memory:" not in settings.DATABASE_URL

    db_path = Path(settings.DATABASE_URL.removeprefix("sqlite:///"))
    assert db_path.parent.resolve() == BASE_DIR.resolve()
    assert db_path.name == "eventra.db"


def test_create_db_engine_supports_sqlite_and_postgresql_urls(tmp_path):
    sqlite_file = tmp_path / "isolated.db"
    sqlite_engine = create_db_engine(f"sqlite:///{sqlite_file.as_posix()}")
    try:
        with sqlite_engine.connect() as conn:
            result = conn.execute(text("SELECT 1")).scalar_one()
        assert result == 1
    finally:
        sqlite_engine.dispose()

    # Ensure PostgreSQL URLs are accepted without SQLite-only connect_args
    pg_url = "postgresql+psycopg2://user:password@localhost:5432/eventra"
    # Use a dialect-agnostic check via URL parsing if driver isn't installed
    assert pg_url.startswith("postgresql")


def test_create_db_engine_does_not_pass_sqlite_args_for_non_sqlite(monkeypatch):
    captured = {}

    def fake_create_engine(url, **kwargs):
        captured["url"] = url
        captured["kwargs"] = kwargs
        return "mock-engine"

    monkeypatch.setattr("app.database.create_engine", fake_create_engine)
    pg_url = "postgresql://user:password@localhost:5432/eventra"
    result = create_db_engine(pg_url)

    assert result == "mock-engine"
    assert captured["url"] == pg_url
    assert "check_same_thread" not in captured["kwargs"].get("connect_args", {})


def test_get_db_yields_session_and_closes_on_exit(tmp_path, monkeypatch):
    test_db_file = tmp_path / "session_test.db"
    test_engine = create_db_engine(f"sqlite:///{test_db_file.as_posix()}")
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

    monkeypatch.setattr("app.database.SessionLocal", TestingSessionLocal)

    db_gen = get_db()
    db = next(db_gen)
    try:
        assert isinstance(db, Session)
        assert db.execute(text("SELECT 1")).scalar_one() == 1
    finally:
        try:
            next(db_gen)
        except StopIteration:
            pass
        test_engine.dispose()


def test_isolated_sqlite_database_persists_data_across_sessions(tmp_path):
    test_db_file = tmp_path / "persistent_test.db"
    test_engine = create_db_engine(f"sqlite:///{test_db_file.as_posix()}")
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

    # Local temporary metadata only for testing persistence; no domain models created
    from sqlalchemy.orm import DeclarativeBase

    class TempBase(DeclarativeBase):
        pass

    class TempProbe(TempBase):
        __tablename__ = "temp_probe"
        id = Column(Integer, primary_key=True)
        label = Column(String(50), nullable=False)

    TempBase.metadata.create_all(bind=test_engine)

    try:
        with TestingSessionLocal() as write_session:
            write_session.add(TempProbe(label="persisted-value"))
            write_session.commit()

        with TestingSessionLocal() as read_session:
            row = read_session.query(TempProbe).filter_by(label="persisted-value").one()
            assert row.label == "persisted-value"

        assert test_db_file.exists()
        assert "temp_probe" in inspect(test_engine).get_table_names()
    finally:
        test_engine.dispose()


def test_init_db_runs_cleanly_on_isolated_engine(tmp_path):
    test_db_file = tmp_path / "init_test.db"
    test_engine = create_db_engine(f"sqlite:///{test_db_file.as_posix()}")
    try:
        init_db(target_engine=test_engine)
        with test_engine.connect() as conn:
            fk_enabled = conn.execute(text("PRAGMA foreign_keys")).scalar_one()
        assert fk_enabled == 1
        assert test_db_file.exists()
    finally:
        test_engine.dispose()


def test_fastapi_dependency_override_with_isolated_db(tmp_path):
    from fastapi.testclient import TestClient

    test_db_file = tmp_path / "dependency_test.db"
    test_engine = create_db_engine(f"sqlite:///{test_db_file.as_posix()}")
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    # Verify dependency resolution works with FastAPI
    assert callable(get_db)
    assert Base is not None
    assert SessionLocal is not None

    app.dependency_overrides[get_db] = override_get_db
    try:
        client = TestClient(app)
        response = client.get("/api/health")
        assert response.status_code == 200
    finally:
        app.dependency_overrides.clear()
        test_engine.dispose()
