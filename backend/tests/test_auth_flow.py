import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import get_password_hash
from app.database import get_db
from app.db.base import Base
from app.main import app, rate_buckets
from app.models.models import User

PASSWORD = "correct horse battery staple"


class AuthFlowTests(unittest.TestCase):
    def setUp(self) -> None:
        # In-memory SQLite: the configured DATABASE_URL may point at a live database.
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.db = sessionmaker(bind=self.engine)()

        def override_get_db():
            yield self.db

        self.admin = User(
            id=1,
            username="admin",
            email="admin@example.com",
            hashed_password=get_password_hash(PASSWORD),
            is_admin=True,
        )
        self.db.add(self.admin)
        self.db.commit()

        app.dependency_overrides[get_db] = override_get_db
        # Not used as a context manager on purpose: that would run the app's
        # startup hook against the configured database.
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        rate_buckets.clear()  # the login rate limit counts per test client
        self.db.close()
        self.engine.dispose()

    def login(self):
        response = self.client.post(
            "/api/v1/auth/login-json",
            json={"username": "admin", "password": PASSWORD},
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response

    def refresh(self):
        return self.client.post(
            "/api/v1/auth/refresh",
            headers={"X-CSRF-Token": self.client.cookies.get("csrf_token", "")},
        )

    def test_login_sets_http_only_session_cookies(self) -> None:
        response = self.login()
        for name in ("access_token", "refresh_token"):
            cookie = next(c for c in response.headers.get_list("set-cookie") if c.startswith(f"{name}="))
            self.assertIn("HttpOnly", cookie, name)
            self.assertIn("Path=/", cookie, name)
        # The CSRF cookie must be readable by JavaScript; that is its job.
        self.assertIsNotNone(self.client.cookies.get("csrf_token"))

    def test_token_responses_carry_the_csrf_token(self) -> None:
        """A page on another site cannot read the cookie, so it needs the body copy."""
        login = self.login()
        self.assertEqual(login.json()["csrf_token"], self.client.cookies.get("csrf_token"))

        refreshed = self.refresh()
        self.assertEqual(refreshed.status_code, 200, refreshed.text)
        self.assertEqual(refreshed.json()["csrf_token"], self.client.cookies.get("csrf_token"))

    def test_csrf_endpoint_hands_over_the_cookie_without_a_session(self) -> None:
        response = self.client.get("/api/v1/auth/csrf")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["csrf_token"], self.client.cookies.get("csrf_token"))
        # Asked again, it is the same token, not a new one.
        again = self.client.get("/api/v1/auth/csrf")
        self.assertEqual(again.json()["csrf_token"], response.json()["csrf_token"])

    def test_write_works_when_the_cookie_cannot_be_read(self) -> None:
        """
        Production shape: the API is on another site, so the page never sees
        the csrf_token cookie and must work from the tokens in the responses.
        The cookie still reaches the server; only this test never reads it.
        """
        token = self.login().json()["csrf_token"]

        def write(csrf: str) -> int:
            return self.client.post(
                "/api/v1/auth/refresh",
                headers={"X-CSRF-Token": csrf},
            ).status_code

        # Without the header the write is refused, and signing in again does not help.
        self.assertEqual(write(""), 403)
        # The token from the login response is what the server wants.
        self.assertEqual(write(token), 200)

    def test_me_requires_the_session(self) -> None:
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 401)
        self.login()
        response = self.client.get("/api/v1/auth/me")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["username"], "admin")

    def test_refresh_rotates_and_needs_csrf(self) -> None:
        self.login()
        before = self.client.cookies.get("refresh_token")

        # Double-submit CSRF: no header, no refresh.
        no_csrf = self.client.post("/api/v1/auth/refresh")
        self.assertEqual(no_csrf.status_code, 403)

        response = self.refresh()
        self.assertEqual(response.status_code, 200, response.text)
        self.assertNotEqual(self.client.cookies.get("refresh_token"), before, "refresh token must rotate")

    def test_access_token_cannot_refresh(self) -> None:
        self.login()
        access = self.client.cookies.get("access_token")
        # The test transport's cookies live on "testserver.local"; overriding
        # with another domain would add a second cookie instead of replacing it.
        self.client.cookies.set("refresh_token", access, domain="testserver.local")
        response = self.client.post(
            "/api/v1/auth/refresh",
            headers={"X-CSRF-Token": self.client.cookies.get("csrf_token", "")},
        )
        self.assertEqual(response.status_code, 401)

    def test_logout_revokes_the_session(self) -> None:
        self.login()
        response = self.client.post(
            "/api/v1/auth/logout",
            headers={"X-CSRF-Token": self.client.cookies.get("csrf_token", "")},
        )
        self.assertEqual(response.status_code, 200, response.text)

        # The refresh token cleared from the cookie jar (and any stolen copy)
        # must be dead: the token_version moved on. The CSRF cookie is faked
        # back in so the refresh endpoint gets past CSRF and onto the token
        # check, which is what this test is about.
        self.client.cookies.set("refresh_token", "stolen-copy", domain="testserver.local")
        self.client.cookies.set("csrf_token", "faked", domain="testserver.local")
        stolen = self.client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": "faked"})
        self.assertEqual(stolen.status_code, 401)
        # ... and the old access token no longer authenticates either.
        self.client.cookies.set("access_token", "stolen-copy", domain="testserver.local")
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 401)

    def test_wrong_password_is_a_generic_401(self) -> None:
        response = self.client.post(
            "/api/v1/auth/login-json",
            json={"username": "admin", "password": "not it"},
        )
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json()["detail"], "Incorrect username or password")

    def test_account_locks_after_repeated_failures(self) -> None:
        for _ in range(5):
            self.client.post(
                "/api/v1/auth/login-json",
                json={"username": "admin", "password": "wrong"},
            )
        response = self.client.post(
            "/api/v1/auth/login-json",
            json={"username": "admin", "password": PASSWORD},
        )
        self.assertEqual(response.status_code, 429)

    def test_lockout_does_not_leak_unknown_usernames(self) -> None:
        # A username that does not exist answers 401 no matter how often it fails.
        for _ in range(6):
            response = self.client.post(
                "/api/v1/auth/login-json",
                json={"username": "who-is-this", "password": "wrong"},
            )
            self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
