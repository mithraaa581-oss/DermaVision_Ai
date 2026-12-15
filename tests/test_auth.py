import os
import tempfile
import unittest
from unittest.mock import patch

import database
from app import app as flask_app

FINDINGS = {
    field: {"detected": False, "confidence": 12, "count": 0}
    for field in ("pimples", "white_heads", "black_heads", "acne")
}
LEVELS = {
    "acne": "low",
    "pimples": "low",
    "white_heads": "low",
    "black_heads": "low",
    "pores": "medium",
    "visual_texture": "medium",
    "skin_type": "medium",
}
QUESTION = "What was the name of your first pet?"
ANSWER = "biscuit"


class UsernameAccountTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.env = patch.dict(
            os.environ,
            {"DERMAVISION_DB": os.path.join(self.temp_dir.name, "test.db")},
        )
        self.env.start()
        database.init_db()
        self.client = flask_app.test_client()

    def tearDown(self):
        self.env.stop()
        self.temp_dir.cleanup()

    # -- helpers ---------------------------------------------------------

    def register(
        self,
        username,
        password="correct-horse",
        name="Test User",
        question=QUESTION,
        answer=ANSWER,
    ):
        response = self.client.post(
            "/api/auth/register",
            json={
                "username": username,
                "password": password,
                "name": name,
                "question": question,
                "answer": answer,
            },
        )
        return response

    def register_ok(self, username, **kwargs):
        response = self.register(username, **kwargs)
        self.assertEqual(response.status_code, 201, response.get_data(as_text=True))
        return response.get_json()

    def login(self, username, password="correct-horse"):
        return self.client.post(
            "/api/auth/login",
            json={"username": username, "password": password},
        )

    def login_ok(self, username, password="correct-horse"):
        response = self.login(username, password)
        self.assertEqual(response.status_code, 200, response.get_data(as_text=True))
        return response.get_json()

    def logout(self):
        response = self.client.get("/api/logout?json=1")
        self.assertEqual(response.status_code, 200)

    def save_scan(self, score=88):
        response = self.client.post(
            "/api/scans",
            json={
                "score": score,
                "skin_type": "Combination",
                "skin_texture": "combination",
                "levels": LEVELS,
                "findings": FINDINGS,
                "metrics": {"visible_texture_signal": 1.2},
                "note": "Test scan",
                "thumbnail": "",
            },
        )
        self.assertEqual(response.status_code, 200, response.get_data(as_text=True))
        return response.get_json()["scan"]

    # -- sign in and returning history -----------------------------------

    def test_same_username_sees_older_progress_after_login(self):
        created = self.register_ok("returning", name="Returning User")
        self.assertEqual(created["status"], "created")
        saved = self.save_scan(91)
        self.assertEqual(saved["score"], 91)

        self.logout()
        guest_progress = self.client.get("/api/progress").get_json()
        self.assertEqual(guest_progress["scans"], [])
        self.assertFalse(guest_progress["authenticated"])

        again = self.login_ok("returning")
        self.assertEqual(again["saved_scans"], 1)
        self.assertEqual(again["name"], "Returning User")

        progress = self.client.get("/api/progress").get_json()
        self.assertEqual(len(progress["scans"]), 1)
        self.assertEqual(progress["scans"][0]["score"], 91)

    def test_username_is_case_insensitive_and_unique(self):
        self.register_ok("MiXeD.Case")
        duplicate = self.register("mixed.case", name="Someone Else")
        self.assertEqual(duplicate.status_code, 409)
        self.assertIn("already exists", duplicate.get_json()["error"])

        self.logout()
        self.login_ok("mixed.case")

    def test_one_user_cannot_read_another_users_records(self):
        self.register_ok("first-user", name="First User")
        self.save_scan(94)
        self.logout()

        second = self.register_ok("second-user", name="Second User")
        self.assertEqual(second["saved_scans"], 0)
        self.assertEqual(self.client.get("/api/progress").get_json()["scans"], [])

        self.save_scan(50)
        self.logout()

        self.login_ok("first-user")
        scores = [
            scan["score"]
            for scan in self.client.get("/api/progress").get_json()["scans"]
        ]
        self.assertEqual(scores, [94])

    def test_each_user_gets_a_separate_database_file(self):
        self.register_ok("db-one")
        first_path = database.user_db_path("db-one")
        self.logout()

        self.register_ok("db-two")
        second_path = database.user_db_path("db-two")

        self.assertNotEqual(first_path, second_path)
        self.assertTrue(os.path.exists(first_path))
        self.assertTrue(os.path.exists(second_path))
        self.assertEqual(
            os.path.dirname(first_path), os.path.dirname(second_path)
        )

    def test_custom_steps_and_completions_are_per_user(self):
        self.register_ok("steps-a")
        created = self.client.post(
            "/api/routine/custom",
            json={"name": "My personal serum", "category": "Serum"},
        )
        self.assertEqual(created.status_code, 201)
        step_id = created.get_json()["step"]["id"]

        completion = self.client.post(
            "/api/routine/completions",
            json={"mode": "AM", "item_key": step_id, "completed": True},
        )
        self.assertEqual(completion.status_code, 200)
        self.logout()

        self.register_ok("steps-b")
        routine = self.client.get("/api/routine").get_json()
        self.assertEqual(routine["custom_steps"], [])
        self.assertEqual(routine["completions"], {})

        forbidden_delete = self.client.delete(f"/api/routine/custom/{step_id}")
        self.assertEqual(forbidden_delete.status_code, 404)

    def test_writes_require_a_signed_in_session(self):
        calls = (
            ("/api/routine/select", {"product_ids": []}),
            ("/api/routine/items", {"name": "Guest step", "category": "Serum"}),
            ("/api/routine/custom", {"name": "Guest step", "category": "Serum"}),
            (
                "/api/routine/completions",
                {"mode": "AM", "item_key": "x", "completed": True},
            ),
        )
        for path, payload in calls:
            with self.subTest(path=path):
                response = self.client.post(path, json=payload)
                self.assertEqual(response.status_code, 401)

    # -- validation ------------------------------------------------------

    def test_registration_validates_username_and_password(self):
        bad_username = self.register("no spaces allowed")
        self.assertEqual(bad_username.status_code, 400)

        short_username = self.register("ab")
        self.assertEqual(short_username.status_code, 400)

        weak_password = self.register("valid-name", password="short")
        self.assertEqual(weak_password.status_code, 400)
        self.assertIn("at least 8", weak_password.get_json()["error"])

        missing_answer = self.register("valid-name", answer="")
        self.assertEqual(missing_answer.status_code, 400)

    def test_login_rejects_wrong_password_and_unknown_user(self):
        self.register_ok("locked-user")
        self.logout()

        wrong = self.login("locked-user", "not-the-password")
        self.assertEqual(wrong.status_code, 401)

        unknown = self.login("nobody-here", "correct-horse")
        self.assertEqual(unknown.status_code, 401)

        self.assertEqual(self.client.get("/api/progress").get_json()["scans"], [])

    # -- password recovery ----------------------------------------------

    def test_security_question_resets_password_and_keeps_records(self):
        self.register_ok("recover-me", name="Recover Me")
        self.save_scan(73)
        self.logout()

        question = self.client.post(
            "/api/auth/recovery-question", json={"username": "recover-me"}
        )
        self.assertEqual(question.status_code, 200)
        self.assertEqual(question.get_json()["question"], QUESTION)

        wrong_answer = self.client.post(
            "/api/auth/reset-password",
            json={
                "username": "recover-me",
                "answer": "not-it",
                "password": "new-password-123",
            },
        )
        self.assertEqual(wrong_answer.status_code, 400)

        reset = self.client.post(
            "/api/auth/reset-password",
            json={
                "username": "recover-me",
                "answer": "  BISCUIT ",
                "password": "new-password-123",
            },
        )
        self.assertEqual(reset.status_code, 200, reset.get_data(as_text=True))

        self.assertEqual(self.login("recover-me").status_code, 401)
        self.login_ok("recover-me", "new-password-123")

        progress = self.client.get("/api/progress").get_json()
        self.assertEqual([scan["score"] for scan in progress["scans"]], [73])

    def test_recovery_question_hides_unknown_usernames(self):
        response = self.client.post(
            "/api/auth/recovery-question", json={"username": "missing-user"}
        )
        self.assertEqual(response.status_code, 404)

    # -- profile ---------------------------------------------------------

    def test_profile_username_and_email_changes_are_rejected(self):
        self.register_ok("stable-user", name="Stable User")
        self.save_scan(77)

        username_change = self.client.put(
            "/api/profile", json={"username": "renamed-user"}
        )
        self.assertEqual(username_change.status_code, 400)
        self.assertIn("cannot be changed", username_change.get_json()["error"])

        email_change = self.client.put(
            "/api/profile", json={"email": "someone@example.com"}
        )
        self.assertEqual(email_change.status_code, 400)
        self.assertEqual(
            len(self.client.get("/api/progress").get_json()["scans"]), 1
        )

    def test_analysis_page_redirects_guests_to_sign_in(self):
        guest = self.client.get("/analysis")
        self.assertEqual(guest.status_code, 302)
        from urllib.parse import unquote

        location = unquote(guest.headers["Location"])
        self.assertIn("/login", location)
        self.assertIn("next=/analysis", location)

        self.register_ok("scan-user")
        self.assertEqual(self.client.get("/analysis").status_code, 200)

    def test_profile_name_update_is_reflected_in_session(self):
        self.register_ok("name-change", name="Old Name")
        response = self.client.put("/api/profile", json={"name": "New Name"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["name"], "New Name")
        self.assertEqual(
            self.client.get("/api/summary").get_json()["profile"]["name"],
            "New Name",
        )


if __name__ == "__main__":
    unittest.main()
