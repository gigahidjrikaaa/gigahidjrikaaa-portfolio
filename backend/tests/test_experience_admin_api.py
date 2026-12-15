import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import get_current_admin_user
from app.database import get_db
from app.db.base import Base
from app.main import app
from app.models.models import User


class ExperienceAdminApiTests(unittest.TestCase):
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

        admin = User(
            id=1,
            username="admin",
            email="admin@example.com",
            hashed_password="not-a-real-hash",
            is_admin=True,
        )
        self.db.add(admin)
        self.db.commit()
        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_current_admin_user] = lambda: admin
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        self.db.close()
        self.engine.dispose()

    def payload(self, **overrides) -> dict:
        base = {
            "title": "Full Stack Developer",
            "company": "Sumbu Labs",
            "location": "Yogyakarta, Indonesia",
            "period": "Jun 2023 - Present",
            "description": "Built a mental health platform.",
        }
        base.update(overrides)
        return base

    def test_role_details_are_stored_and_returned(self) -> None:
        response = self.client.post(
            "/api/v1/admin/experience",
            json=self.payload(
                employment_type="Full-time",
                workplace_type="Hybrid",
                skills="Next.js, FastAPI, Redis",
                link_url="https://example.com/project",
            ),
        )
        self.assertEqual(response.status_code, 200, response.text)
        for field, value in (
            ("employment_type", "Full-time"),
            ("workplace_type", "Hybrid"),
            ("skills", "Next.js, FastAPI, Redis"),
            ("link_url", "https://example.com/project"),
        ):
            self.assertEqual(response.json()[field], value, field)

        # The public timeline serves the same values.
        public = self.client.get("/api/v1/experience/")
        self.assertEqual(public.status_code, 200, public.text)
        self.assertEqual(public.json()[0]["workplace_type"], "Hybrid")

    def test_entries_without_role_details_still_work(self) -> None:
        response = self.client.post("/api/v1/admin/experience", json=self.payload())
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIsNone(response.json()["employment_type"])
        self.assertIsNone(response.json()["skills"])

    def test_role_details_can_be_set_and_cleared_later(self) -> None:
        created = self.client.post("/api/v1/admin/experience", json=self.payload()).json()
        updated = self.client.put(
            f"/api/v1/admin/experience/{created['id']}",
            json={"employment_type": "Contract", "workplace_type": "Remote", "skills": "Python"},
        )
        self.assertEqual(updated.status_code, 200, updated.text)
        self.assertEqual(updated.json()["employment_type"], "Contract")

        cleared = self.client.put(
            f"/api/v1/admin/experience/{created['id']}",
            json={"employment_type": None, "skills": None},
        )
        self.assertEqual(cleared.status_code, 200, cleared.text)
        self.assertIsNone(cleared.json()["employment_type"])
        self.assertEqual(cleared.json()["workplace_type"], "Remote")


if __name__ == "__main__":
    unittest.main()
