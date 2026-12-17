import unittest
from unittest.mock import patch
import os
from fastapi.testclient import TestClient
from app.main import app
from app.core.config import settings
from app.core.database import close_db_pool, DatabaseUnavailableError
from app.schemas.task import Task
from app.services import task_store
from tests.db_test_utils import setup_test_database, teardown_test_database


class TestTasksApi(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db_type = setup_test_database()
        cls.client = TestClient(app)
        from app.services import auth_store
        cls.user, cls.token = auth_store.register_email_user(
            name="Tasks Tester",
            email=f"tasktester_{id(cls)}@example.com",
            password="SecurePassword123!"
        )
        cls.auth_headers = {"Authorization": f"Bearer {cls.token}"}

    @classmethod
    def tearDownClass(cls):
        teardown_test_database()

    def setUp(self):
        self.client.headers.clear()
        self.client.headers.update(self.auth_headers)
        with task_store.get_db_connection() as conn:
            with conn.cursor() as cursor:
                cursor.execute("DELETE FROM tasks")

    def test_unauthenticated_request_returns_401(self):
        self.client.headers.clear()
        res = self.client.get("/api/tasks")
        self.assertEqual(res.status_code, 401)
        self.assertIn("Authentication required", res.json()["detail"])

    def test_invalid_token_returns_401(self):
        self.client.headers.clear()
        res = self.client.get("/api/tasks", headers={"Authorization": "Bearer invalid.tampered.token"})
        self.assertEqual(res.status_code, 401)

    def test_expired_token_returns_401(self):
        from app.services import auth_store
        expired_token = auth_store.create_access_token(
            user_id="expired-user",
            name="Expired User",
            expires_in_seconds=-100
        )
        self.client.headers.clear()
        res = self.client.get("/api/tasks", headers={"Authorization": f"Bearer {expired_token}"})
        self.assertEqual(res.status_code, 401)

    def test_user_isolation_and_idor_prevention(self):
        from app.services import auth_store
        # User 1 creates task
        task = self.client.post("/api/tasks", json={"title": "Confidential Project Task"}).json()
        task_id = task["id"]

        # User 2 logs in
        _user2, token2 = auth_store.register_email_user(
            name="Another User",
            email=f"user2_{id(self)}@example.com",
            password="AnotherPassword123!"
        )
        user2_headers = {"Authorization": f"Bearer {token2}"}

        # User 2 attempts to read User 1's task
        res_get = self.client.get(f"/api/tasks/{task_id}", headers=user2_headers)
        self.assertEqual(res_get.status_code, 404)

        # User 2 attempts to modify User 1's task
        res_patch = self.client.patch(
            f"/api/tasks/{task_id}",
            json={"title": "Hacked Title"},
            headers=user2_headers
        )
        self.assertEqual(res_patch.status_code, 404)

        # User 2 attempts to toggle User 1's task
        res_toggle = self.client.patch(f"/api/tasks/{task_id}/toggle", headers=user2_headers)
        self.assertEqual(res_toggle.status_code, 404)

        # User 2 attempts to delete User 1's task
        res_delete = self.client.delete(f"/api/tasks/{task_id}", headers=user2_headers)
        self.assertEqual(res_delete.status_code, 404)

        # User 2 listing tasks should not see User 1's task
        res_list = self.client.get("/api/tasks", headers=user2_headers)
        self.assertEqual(res_list.status_code, 200)
        self.assertEqual(len(res_list.json()), 0)

        # User 1 still has their task intact
        res_user1 = self.client.get(f"/api/tasks/{task_id}")
        self.assertEqual(res_user1.status_code, 200)
        self.assertEqual(res_user1.json()["title"], "Confidential Project Task")

    def test_create_task_full(self):
        payload = {
            "title": "Submit DBMS Assignment",
            "description": "Voice input: 'kal subah 10 baje dbms assignment'",
            "scheduled_date": "2026-10-06",
            "scheduled_time": "10:00",
            "priority": "high",
            "category": "study",
            "reminder_required": True,
            "original_transcript": "kal subah 10 baje dbms assignment submit karna hai",
            "language": "hinglish"
        }
        res = self.client.post("/api/tasks", json=payload)
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertIn("id", data)
        self.assertEqual(data["title"], "Submit DBMS Assignment")
        self.assertEqual(data["category"], "study")
        self.assertEqual(data["priority"], "high")
        self.assertEqual(data["status"], "pending")
        self.assertEqual(data["scheduled_time"], "10:00")

    def test_create_task_minimal(self):
        payload = {"title": "Quick reminder"}
        res = self.client.post("/api/tasks", json=payload)
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertEqual(data["title"], "Quick reminder")
        self.assertEqual(data["priority"], "medium")
        self.assertEqual(data["category"], "general")
        self.assertEqual(data["status"], "pending")
        self.assertTrue(data["reminder_required"])

    def test_get_tasks_and_filter(self):
        # Insert 2 tasks
        t1 = self.client.post("/api/tasks", json={"title": "Task 1"}).json()
        t2 = self.client.post("/api/tasks", json={"title": "Task 2"}).json()

        # Toggle t2 to completed
        self.client.patch(f"/api/tasks/{t2['id']}/toggle")

        # List all
        res_all = self.client.get("/api/tasks")
        self.assertEqual(res_all.status_code, 200)
        self.assertEqual(len(res_all.json()), 2)

        # Filter pending
        res_pending = self.client.get("/api/tasks?status=pending")
        self.assertEqual(res_pending.status_code, 200)
        tasks_p = res_pending.json()
        self.assertEqual(len(tasks_p), 1)
        self.assertEqual(tasks_p[0]["id"], t1["id"])

        # Filter completed
        res_completed = self.client.get("/api/tasks?status=completed")
        self.assertEqual(res_completed.status_code, 200)
        tasks_c = res_completed.json()
        self.assertEqual(len(tasks_c), 1)
        self.assertEqual(tasks_c[0]["id"], t2["id"])

    def test_get_single_task(self):
        created = self.client.post("/api/tasks", json={"title": "Gym workout"}).json()
        task_id = created["id"]

        res = self.client.get(f"/api/tasks/{task_id}")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["title"], "Gym workout")

    def test_get_single_task_not_found(self):
        res = self.client.get("/api/tasks/non-existent-uuid")
        self.assertEqual(res.status_code, 404)

    def test_update_task(self):
        created = self.client.post("/api/tasks", json={"title": "Call Rahul"}).json()
        task_id = created["id"]

        update_payload = {
            "title": "Call Rahul Urgent",
            "priority": "high",
            "category": "personal"
        }
        res = self.client.patch(f"/api/tasks/{task_id}", json=update_payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["title"], "Call Rahul Urgent")
        self.assertEqual(data["priority"], "high")
        self.assertEqual(data["category"], "personal")

    def test_update_task_not_found(self):
        res = self.client.patch("/api/tasks/fake-id", json={"title": "New Title"})
        self.assertEqual(res.status_code, 404)

    def test_toggle_task_status(self):
        created = self.client.post("/api/tasks", json={"title": "Read chapter 4"}).json()
        task_id = created["id"]
        self.assertEqual(created["status"], "pending")

        # Toggle to completed
        res1 = self.client.patch(f"/api/tasks/{task_id}/toggle")
        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.json()["status"], "completed")

        # Toggle back to pending
        res2 = self.client.patch(f"/api/tasks/{task_id}/toggle")
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(res2.json()["status"], "pending")

    def test_toggle_task_not_found(self):
        res = self.client.patch("/api/tasks/fake-id/toggle")
        self.assertEqual(res.status_code, 404)

    def test_delete_task(self):
        created = self.client.post("/api/tasks", json={"title": "Delete me"}).json()
        task_id = created["id"]

        res = self.client.delete(f"/api/tasks/{task_id}")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["id"], task_id)

        # Confirm deleted
        res_get = self.client.get(f"/api/tasks/{task_id}")
        self.assertEqual(res_get.status_code, 404)

    def test_delete_task_not_found(self):
        res = self.client.delete("/api/tasks/fake-id")
        self.assertEqual(res.status_code, 404)

    def test_invalid_status_filter_validation(self):
        res = self.client.get("/api/tasks?status=invalid_status")
        self.assertEqual(res.status_code, 422)

    def test_task_validation_rejects_blank_title_and_bad_datetime(self):
        self.assertEqual(self.client.post("/api/tasks", json={"title": "   "}).status_code, 422)
        self.assertEqual(
            self.client.post("/api/tasks", json={"title": "Valid", "scheduled_date": "10-06-2026"}).status_code,
            422,
        )
        self.assertEqual(
            self.client.post("/api/tasks", json={"title": "Valid", "scheduled_time": "25:99"}).status_code,
            422,
        )

    def test_filter_and_stats_endpoints(self):
        self.client.post("/api/tasks", json={
            "title": "Study Operating Systems",
            "category": "study",
            "priority": "high",
            "scheduled_date": "2099-01-01",
        })
        self.client.post("/api/tasks", json={
            "title": "Pay Internet Bill",
            "category": "finance",
            "priority": "medium",
            "scheduled_date": "2020-01-01",
        })

        filtered = self.client.get("/api/tasks?category=study&priority=high&q=operating")
        self.assertEqual(filtered.status_code, 200)
        self.assertEqual(len(filtered.json()), 1)
        self.assertEqual(filtered.json()[0]["title"], "Study Operating Systems")

        stats_res = self.client.get("/api/tasks/stats")
        self.assertEqual(stats_res.status_code, 200)
        stats = stats_res.json()
        self.assertEqual(stats["total"], 2)
        self.assertEqual(stats["pending"], 2)
        self.assertEqual(stats["overdue"], 1)
        self.assertEqual(stats["high_priority"], 1)
        self.assertIn("x-request-id", stats_res.headers)
        self.assertIn("x-process-time-ms", stats_res.headers)


class TestTasksApiWithoutDatabase(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.client.headers["Authorization"] = "Bearer test_token_without_db"
        self.task = Task(
            id="task-id",
            title="API task",
            status="pending",
            created_at="2026-10-15T10:00:00",
        )

    def test_list_response_uses_existing_task_shape(self):
        with patch(
            "app.api.tasks.task_store.get_tasks",
            return_value=[self.task],
        ):
            response = self.client.get("/api/tasks")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()[0]["id"], "task-id")
        self.assertEqual(response.json()[0]["title"], "API task")
        self.assertIn("scheduled_date", response.json()[0])

    def test_create_keeps_201_and_task_response(self):
        with patch(
            "app.api.tasks.task_store.create_task",
            return_value=self.task,
        ):
            response = self.client.post("/api/tasks", json={"title": "API task"})

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["id"], "task-id")
        self.assertEqual(response.json()["status"], "pending")

    def test_missing_task_keeps_404(self):
        with patch(
            "app.api.tasks.task_store.get_task",
            return_value=None,
        ):
            response = self.client.get("/api/tasks/missing")

        self.assertEqual(response.status_code, 404)

    def test_database_outage_returns_sanitized_503(self):
        with patch(
            "app.api.tasks.task_store.get_tasks",
            side_effect=DatabaseUnavailableError("connection details must not leak"),
        ):
            response = self.client.get("/api/tasks")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"detail": "Database temporarily unavailable."})


if __name__ == "__main__":
    unittest.main()
