import pytest
from fastapi.testclient import TestClient

from src import app


@pytest.fixture
def client(monkeypatch):
    activities = {
        "Book Club": {
            "description": "Discuss books",
            "schedule": "Mondays",
            "max_participants": 10,
            "participants": ["alex@example.org"],
        },
        "Robotics": {
            "description": "Build robots",
            "schedule": "Fridays",
            "max_participants": 8,
            "participants": ["alex@example.org", "sam@example.org"],
        },
    }
    monkeypatch.setattr(app, "activities", activities)
    with TestClient(app.app) as test_client:
        yield test_client


def test_root_redirects_to_homepage(client):
    response = client.get("/", follow_redirects=False)
    assert response.status_code == 307
    assert response.headers["location"] == "/static/index.html"

    homepage = client.get(response.headers["location"])
    assert homepage.status_code == 200
    assert homepage.headers["content-type"].startswith("text/html")


def test_list_activities(client):
    response = client.get("/activities")
    assert response.status_code == 200
    assert response.json() == app.activities


def test_signup(client):
    expected = client.get("/activities").json()
    response = client.post("/activities/Book Club/signup", params={"email": "sam@example.org"})

    assert response.status_code == 200
    assert response.json() == {"message": "Signed up sam@example.org for Book Club"}
    expected["Book Club"]["participants"] = ["alex@example.org", "sam@example.org"]
    assert client.get("/activities").json() == expected


def test_unregister(client):
    expected = client.get("/activities").json()
    response = client.delete("/activities/Book Club/unregister", params={"email": "alex@example.org"})

    assert response.status_code == 200
    assert response.json() == {"message": "Unregistered alex@example.org from Book Club"}
    expected["Book Club"]["participants"] = []
    assert client.get("/activities").json() == expected


@pytest.mark.parametrize(
    "method, path, status, detail",
    [
        ("POST", "Book Club/signup", 400, "Student already signed up for this activity"),
        ("POST", "Unknown/signup", 404, "Activity not found"),
        ("DELETE", "Unknown/unregister", 404, "Activity not found"),
        ("DELETE", "Book Club/unregister", 404, "Student not registered for this activity"),
    ],
)
def test_rejected_registration_change(client, method, path, status, detail):
    before = client.get("/activities").json()
    email = "alex@example.org" if method == "POST" else "sam@example.org"
    response = client.request(method, f"/activities/{path}", params={"email": email})

    assert response.status_code == status
    assert response.json() == {"detail": detail}
    assert client.get("/activities").json() == before


@pytest.mark.parametrize("method, action", [("POST", "signup"), ("DELETE", "unregister")])
def test_missing_email(client, method, action):
    before = client.get("/activities").json()
    response = client.request(method, f"/activities/Book Club/{action}")

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["query", "email"]
    assert client.get("/activities").json() == before
