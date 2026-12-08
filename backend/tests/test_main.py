import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.database import check_database_connection
from app.main import app


client = TestClient(app)


def test_root_endpoint():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json() == {"message": "Ordergo API", "status": "running"}


def test_health_endpoint():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_database_health_success(monkeypatch):
    monkeypatch.setattr("app.main.check_database_connection", lambda: None)

    response = client.get("/health/database")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_database_health_failure(monkeypatch):
    def fail_connection():
        raise OperationalError("SELECT 1", {}, Exception("connection refused"))

    monkeypatch.setattr("app.main.check_database_connection", fail_connection)

    response = client.get("/health/database")

    assert response.status_code == 503
    assert response.json() == {"detail": "Database connection is unavailable"}


def test_connection_check_does_not_hide_database_failure(monkeypatch):
    class BrokenConnection:
        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc_value, traceback):
            return False

        def execute(self, statement):
            raise OperationalError(statement, {}, Exception("connection refused"))

    class BrokenEngine:
        def connect(self):
            return BrokenConnection()

    monkeypatch.setattr("app.database.engine", BrokenEngine())

    with pytest.raises(OperationalError):
        check_database_connection()
