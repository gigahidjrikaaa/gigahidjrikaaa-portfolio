import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import get_current_admin_user
from app.database import get_db
from app.db.base import Base
from app.main import app
from app.models.models import BlogPost, User


def body_with_words(count: int) -> str:
    return "<p>" + " ".join(["word"] * count) + "</p>"


class BlogAdminApiTests(unittest.TestCase):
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
            hashed_password="not-a-real-hash",
            is_admin=True,
        )
        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_current_admin_user] = lambda: self.admin
        # Not used as a context manager on purpose: that would run the app's
        # startup hook against the configured database.
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        self.db.close()
        self.engine.dispose()

    def create_post(self, **overrides) -> dict:
        payload = {
            "title": "Original title",
            "slug": "test-post",
            "content": body_with_words(250),
            "status": "draft",
        }
        payload.update(overrides)
        response = self.client.post("/api/v1/admin/blog", json=payload)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def reading_time(self, post_id: int) -> dict:
        response = self.client.get(f"/api/v1/admin/blog/{post_id}/metrics")
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_create_computes_reading_time_from_content(self) -> None:
        post = self.create_post()
        self.assertEqual(post["reading_time_minutes"], 2)
        self.assertFalse(post["reading_time_overridden"])

    def test_create_keeps_a_manual_reading_time(self) -> None:
        post = self.create_post(reading_time_minutes=9, reading_time_overridden=True)
        self.assertEqual(post["reading_time_minutes"], 9)
        self.assertTrue(post["reading_time_overridden"])

    def test_content_changes_never_touch_a_manual_reading_time(self) -> None:
        post = self.create_post(reading_time_minutes=9, reading_time_overridden=True)

        response = self.client.put(
            f"/api/v1/admin/blog/{post['id']}", json={"content": body_with_words(1200)}
        )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["reading_time_minutes"], 9)
        self.assertTrue(response.json()["reading_time_overridden"])

    def test_reset_to_auto_recomputes_from_content(self) -> None:
        post = self.create_post(reading_time_minutes=9, reading_time_overridden=True)

        response = self.client.put(
            f"/api/v1/admin/blog/{post['id']}", json={"reading_time_overridden": False}
        )

        self.assertEqual(response.json()["reading_time_minutes"], 2)
        self.assertFalse(response.json()["reading_time_overridden"])

    def test_echoed_reading_time_does_not_pin_the_value(self) -> None:
        # An older client resubmits the stored field on every save; that must not freeze it.
        post = self.create_post()

        response = self.client.put(
            f"/api/v1/admin/blog/{post['id']}",
            json={"content": body_with_words(600), "reading_time_minutes": 2},
        )

        self.assertEqual(response.json()["reading_time_minutes"], 3)
        self.assertFalse(response.json()["reading_time_overridden"])

    def test_flag_without_any_value_stays_automatic(self) -> None:
        post = self.create_post(content="")
        self.assertIsNone(post["reading_time_minutes"])

        response = self.client.put(
            f"/api/v1/admin/blog/{post['id']}", json={"reading_time_overridden": True}
        )

        self.assertIsNone(response.json()["reading_time_minutes"])
        self.assertFalse(response.json()["reading_time_overridden"])

    def test_update_without_counts_leaves_visitor_counts_alone(self) -> None:
        post = self.create_post(view_count=100, like_count=4)
        stored = self.db.get(BlogPost, post["id"])
        stored.view_count = 105
        stored.like_count = 7
        self.db.commit()

        response = self.client.put(
            f"/api/v1/admin/blog/{post['id']}", json={"title": "Edited title"}
        )

        self.assertEqual(response.json()["view_count"], 105)
        self.assertEqual(response.json()["like_count"], 7)

    def test_explicit_count_correction_is_applied(self) -> None:
        post = self.create_post(view_count=100)

        response = self.client.put(
            f"/api/v1/admin/blog/{post['id']}", json={"view_count": 1000}
        )

        self.assertEqual(response.json()["view_count"], 1000)

    def test_metrics_endpoint_reports_counters(self) -> None:
        post = self.create_post(reading_time_minutes=5, reading_time_overridden=True, like_count=3)
        stored = self.db.get(BlogPost, post["id"])
        stored.view_count = 42
        self.db.commit()

        metrics = self.reading_time(post["id"])

        self.assertEqual(metrics["view_count"], 42)
        self.assertEqual(metrics["like_count"], 3)
        self.assertEqual(metrics["reading_time_minutes"], 5)
        self.assertTrue(metrics["reading_time_overridden"])
        self.assertNotIn("content", metrics)

    def test_metrics_endpoint_requires_an_admin(self) -> None:
        post = self.create_post()
        app.dependency_overrides.pop(get_current_admin_user)

        response = self.client.get(f"/api/v1/admin/blog/{post['id']}/metrics")

        self.assertEqual(response.status_code, 401)

    def test_metrics_endpoint_404s_for_unknown_post(self) -> None:
        response = self.client.get("/api/v1/admin/blog/999999/metrics")
        self.assertEqual(response.status_code, 404)

    def test_out_of_range_metrics_are_rejected(self) -> None:
        for field, value in (
            ("reading_time_minutes", 0),
            ("reading_time_minutes", -3),
            ("view_count", -1),
            ("like_count", -1),
        ):
            with self.subTest(field=field, value=value):
                response = self.client.post(
                    "/api/v1/admin/blog",
                    json={"title": "T", "slug": f"bad-{field}-{value}", field: value},
                )
                self.assertEqual(response.status_code, 422)

    def test_create_requires_a_title_and_a_slug(self) -> None:
        # The editor requires both; the API must refuse them too, not just the UI.
        for payload in ({"slug": "missing-title"}, {"title": "Missing slug"}, {}):
            with self.subTest(payload=payload):
                response = self.client.post("/api/v1/admin/blog", json=payload)
                self.assertEqual(response.status_code, 422)

    def test_saved_content_keeps_its_paragraphs(self) -> None:
        post = self.create_post(content="<p>First.</p><p>Second.</p>")
        self.assertEqual(post["content"], "<p>First.</p><p>Second.</p>")


if __name__ == "__main__":
    unittest.main()
