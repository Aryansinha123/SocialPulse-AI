import unittest
from unittest.mock import patch
from engagement_api import main


class EvidenceTests(unittest.TestCase):
    def test_unavailable(self):
        for error, state in [(FileNotFoundError(), "missing_artifact"), (ValueError(), "invalid_artifact")]:
            with patch.object(main, "get_pair", side_effect=error):
                self.assertEqual(main.campaign_decision_status(), {"state":state, "data":None})

    def test_malformed(self):
        with patch.object(main, "get_pair", return_value=(b"{}", b"{}")):
            self.assertEqual(main.campaign_decision_status()["state"], "invalid_artifact")
