"""Weather-provider response parsing tests."""

import unittest

from app.services.weather_service import DashboardWeatherService


class DashboardWeatherTests(unittest.TestCase):
    def test_provider_weather_is_marked_live(self) -> None:
        reading = DashboardWeatherService._parse_dashboard_weather(
            "Nashik",
            {
                "list": [
                    {"main": {"temp": 31.4, "humidity": 70}, "pop": 0.5}
                ]
            },
        )
        self.assertEqual(reading.source, "live")
        self.assertEqual(reading.rain, 50)

\n