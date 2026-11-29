import unittest
from datetime import datetime
import zoneinfo
from app.services.ai_parser import heuristic_parse_task

class TestUserVoiceExamples(unittest.TestCase):
    def setUp(self):
        self.tz = zoneinfo.ZoneInfo("Asia/Kolkata")
        self.ref_dt = datetime(2026, 10, 6, 9, 0, 0, tzinfo=self.tz)

    def test_database_assignment_hinglish(self):
        # "Kal subah 10 baje database ka assignment submit karna hai."
        res = heuristic_parse_task("Kal subah 10 baje database ka assignment submit karna hai.", self.ref_dt)
        self.assertEqual(res["title"], "Submit Database Assignment")
        self.assertEqual(res["scheduled_date"], "2026-10-07")
        self.assertEqual(res["scheduled_time"], "10:00")
        self.assertEqual(res["category"], "study")

    def test_call_mom_english(self):
        # "Remind me to call mom tomorrow evening."
        res = heuristic_parse_task("Remind me to call mom tomorrow evening.", self.ref_dt)
        self.assertEqual(res["title"], "Call Mom")
        self.assertEqual(res["scheduled_date"], "2026-10-07")
        self.assertEqual(res["scheduled_time"], "18:00")
        self.assertEqual(res["category"], "personal")

    def test_gym_hindi(self):
        # "कल शाम 6 बजे gym जाना है"
        res = heuristic_parse_task("कल शाम 6 बजे gym जाना है", self.ref_dt)
        self.assertEqual(res["title"], "Gym")
        self.assertEqual(res["scheduled_date"], "2026-10-07")
        self.assertEqual(res["scheduled_time"], "18:00")
        self.assertEqual(res["category"], "health")

    def test_gym_punjabi(self):
        # "ਕੱਲ੍ਹ ਸ਼ਾਮ 7 ਵਜੇ gym ਜਾਣਾ ਹੈ"
        res = heuristic_parse_task("ਕੱਲ੍ਹ ਸ਼ਾਮ 7 ਵਜੇ gym ਜਾਣਾ ਹੈ", self.ref_dt)
        self.assertEqual(res["title"], "Gym")
        self.assertEqual(res["scheduled_date"], "2026-10-07")
        self.assertEqual(res["scheduled_time"], "19:00")
        self.assertEqual(res["category"], "health")

    def test_dbms_study_hinglish(self):
        # "Kal shaam 8 baje DBMS padhna hai"
        res = heuristic_parse_task("Kal shaam 8 baje DBMS padhna hai", self.ref_dt)
        self.assertEqual(res["title"], "Study DBMS")
        self.assertEqual(res["scheduled_date"], "2026-10-07")
        self.assertEqual(res["scheduled_time"], "20:00")
        self.assertEqual(res["category"], "study")

    def test_call_rahul(self):
        # "Call Rahul at 6 PM"
        res = heuristic_parse_task("Call Rahul at 6 PM", self.ref_dt)
        self.assertEqual(res["title"], "Call Rahul")
        self.assertEqual(res["scheduled_time"], "18:00")

    def test_gym_at_7pm(self):
        # "Gym at 7 PM"
        res = heuristic_parse_task("Gym at 7 PM", self.ref_dt)
        self.assertEqual(res["title"], "Gym")
        self.assertEqual(res["scheduled_time"], "19:00")
        self.assertEqual(res["category"], "health")

    def test_seminar_october_21st(self):
        # "21st October I have a seminar."
        res = heuristic_parse_task("21st October I have a seminar.", self.ref_dt)
        self.assertEqual(res["title"], "Attend Seminar")
        self.assertEqual(res["scheduled_date"], "2026-10-21")
        self.assertNotEqual(res["scheduled_time"], "21:00")
        self.assertEqual(res["category"], "study")

    def test_workshop_november(self):
        # "15th November workshop"
        res = heuristic_parse_task("15th November workshop", self.ref_dt)
        self.assertEqual(res["title"], "Attend Workshop")
        self.assertEqual(res["scheduled_date"], "2026-11-15")
        self.assertEqual(res["category"], "study")

    def test_study_ddbms_tomorrow(self):
        res = heuristic_parse_task("Remind me to study DDBMS tomorrow.", self.ref_dt)
        self.assertEqual(res["title"], "Study DDBMS")
        self.assertEqual(res["scheduled_date"], "2026-10-07")
        self.assertEqual(res["category"], "study")

    def test_meeting_with_aman_friday(self):
        # Reference date is Tuesday Oct 6 2026. Next Friday is Oct 9 2026.
        res = heuristic_parse_task("I have a meeting with Aman on Friday at 4 PM.", self.ref_dt)
        self.assertEqual(res["title"], "Meeting with Aman")
        self.assertEqual(res["scheduled_date"], "2026-10-09")
        self.assertEqual(res["scheduled_time"], "16:00")
        self.assertEqual(res["category"], "work")

    def test_buy_groceries_this_evening(self):
        res = heuristic_parse_task("Buy groceries this evening.", self.ref_dt)
        self.assertEqual(res["title"], "Buy Groceries")
        self.assertEqual(res["scheduled_date"], "2026-10-06")
        self.assertEqual(res["scheduled_time"], "18:00")
        self.assertEqual(res["category"], "personal")

    def test_finish_assignment_before_monday(self):
        # Reference date is Tuesday Oct 6. Next Monday is Oct 12.
        res = heuristic_parse_task("Finish my assignment before Monday.", self.ref_dt)
        self.assertEqual(res["title"], "Finish My Assignment")
        self.assertEqual(res["scheduled_date"], "2026-10-12")
        self.assertEqual(res["category"], "study")

    def test_call_mother_at_7(self):
        res = heuristic_parse_task("Call my mother at 7.", self.ref_dt)
        self.assertEqual(res["title"], "Call My Mother")
        self.assertEqual(res["scheduled_time"], "07:00")
        self.assertEqual(res["category"], "personal")

    def test_gym_tomorrow_morning(self):
        res = heuristic_parse_task("Gym tomorrow morning.", self.ref_dt)
        self.assertEqual(res["title"], "Gym")
        self.assertEqual(res["scheduled_date"], "2026-10-07")
        self.assertEqual(res["scheduled_time"], "09:00")
        self.assertEqual(res["category"], "health")

    def test_submit_project_next_week(self):
        res = heuristic_parse_task("Submit my project next week.", self.ref_dt)
        self.assertEqual(res["title"], "Submit My Project")
        self.assertEqual(res["scheduled_date"], "2026-10-13")
        self.assertEqual(res["category"], "work")

    def test_pay_electricity_bill_on_the_5th(self):
        # Reference date is Oct 6, 2026. The 5th has passed this month, so 5th of next month is Nov 5, 2026.
        res = heuristic_parse_task("Remind me to pay my electricity bill on the 5th.", self.ref_dt)
        self.assertEqual(res["title"], "Pay My Electricity Bill")
        self.assertEqual(res["scheduled_date"], "2026-11-05")
        self.assertEqual(res["category"], "finance")

    def test_prepare_for_placement_interview_high_priority(self):
        res = heuristic_parse_task("Prepare for placement interview and mark it high priority.", self.ref_dt)
        self.assertEqual(res["title"], "Prepare for Placement Interview")
        self.assertEqual(res["priority"], "high")
        self.assertEqual(res["category"], "work")


if __name__ == '__main__':
    unittest.main()
