"""Offline tests: no external site, local app, or production files are touched."""
from datetime import datetime
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

import build
import source


CHECKED = datetime.fromisoformat("2026-01-02T00:00:00+08:00")
CHART = "https://example.org/cn/bangdan/douyin"
ROBOTS = "https://example.org/robots.txt"


def fixture():
    rows = [dict(id="djgc:test-"+str(rank), rank=rank, title=f"作品{rank}",
                 heat=(31-rank)*10000, tags=["漫剧"] if rank < 17 else [],
                 private_note="not for publication")
            for rank in range(1, 31)]
    for n in (7, 10):
        rows[n]["tags"] = ["AI 漫剧"]
    rows[5]["previous_rank"] = 10
    rows[8]["previous_rank"] = 3
    return dict(date="2026-01-01", rows=rows)


class Response(io.BytesIO):
    def __init__(self, url, body):
        super().__init__(body.encode())
        self.url = url
        self.status = 200
        self.headers = {"Content-Type": "text/plain" if url == ROBOTS else "text/html"}

    def geturl(self):
        return self.url


class DigestTests(TestCase):
    @patch("builtins.print")
    @patch("source.fetch")
    def test_scheduled_error_and_recovery(self, fetch, _log):
        with TemporaryDirectory() as folder:
            path = Path(folder)
            with patch.multiple(build, DOC=path/"brief.json", NEXT=path/".next-check"):
                old = build.summarize(fixture(), CHECKED)
                build.DOC.write_text(json.dumps(old), encoding="utf-8")
                fetch.side_effect = source.AdapterError("rate_limit", "sensitive", retry_after=7200)
                build.scheduled()
                failed = json.loads(build.DOC.read_text(encoding="utf-8"))
                self.assertEqual(failed.pop("failure")["reason"], "rate_limit")
                self.assertEqual(failed, old)
                build.scheduled()
                fetch.assert_called_once()
                fetch.side_effect = None
                fetch.return_value = fixture(), source.INTERVAL
                with patch("build.time.time", return_value=int(build.NEXT.read_text())+1):
                    build.scheduled()
                self.assertNotIn("failure",json.loads(build.DOC.read_text(encoding="utf-8")))

    def test_single_comic_category_and_aggregation(self):
        data = build.summarize(fixture(), CHECKED)
        self.assertEqual([data[k] for k in ("total", "comics", "up", "down", "comparable")],
                         [30, 16, 1, 1, 2])
        self.assertEqual(len(data["bands"]), 6)
        self.assertEqual(data["bands"][0]["avg"], 280000)
        self.assertEqual([r["rank"] for r in data["items"]], list(range(1, 31)))
        self.assertEqual([r["change"] for r in data["items"] if r["change"]], [4, -6])
        self.assertEqual(data["items"][7]["format"], "comic")
        self.assertEqual(data["items"][0]["relative"], 100)
        for forbidden in ("ai_comic", "private_note", "not for publication", "djgc:test"):
            self.assertNotIn(forbidden, json.dumps(data, ensure_ascii=False))

    def test_partial_last_band_and_top_50(self):
        for n in (31, 41, 49, 50, 51, 100):
            test = fixture()
            for rank in range(31, n+1):
                test["rows"].append(dict(id=f"djgc:item-{rank}", rank=rank,
                                         title=f"剧名{rank}", heat=123, tags=["ai_comic"]))
            test["rows"][30]["previous_rank"] = 100
            data = build.summarize(test, CHECKED)
            self.assertEqual(data["total"], min(n, 50))
            self.assertEqual(data["items"][-1]["rank"], min(n, 50))
            self.assertEqual(data["items"][30]["change"], 69)
            self.assertEqual(data["bands"][-1]["end"], min(n, 50))
            self.assertEqual(data["bands"][-1]["avg"], 123)
            self.assertEqual(data["comics"], 16 + min(20, n-30))

    def test_disallowed_or_incomplete_data(self):
        for source_rows in (fixture()["rows"][:-1], fixture()["rows"][0:1] * 30):
            with self.assertRaises(ValueError):
                build.summarize(dict(date="2026-01-01", rows=source_rows), CHECKED)
        test = fixture()
        test["rows"][0].update(title="AI漫剧", tags=[], heat=None)
        data = build.summarize(test, CHECKED)
        self.assertIsNone(data["items"][0]["heat"])
        self.assertIsNone(data["items"][0]["format"])
        self.assertIsNone(data["bands"][0]["avg"])

    def test_proof_requires_matching_publisher_title_and_identifier(self):
        test = fixture()
        known = json.loads((build.HERE / "comic_evidence.json").read_text(encoding="utf-8"))[0]
        first = test["rows"][0]
        first.update(id=known["external_id"], title=known["title"], publisher=known["publisher"])
        self.assertEqual(build.summarize(test, CHECKED)["items"][0]["proof"], known["url"])
        for field in ("publisher", "title", "id"):
            with patch.dict(first, {field: "djgc:wrong"}):
                self.assertIsNone(build.summarize(test, CHECKED)["items"][0]["proof"])

    @patch("source.build_opener")
    def test_invalid_config_makes_no_requests(self, opener):
        for url in ("", CHART + "?id=123", CHART.replace("https:", "http:"), "https://user@" + CHART[8:]):
            with patch.dict("os.environ", DAILY_BOARD_URL=url), self.assertRaises(source.AdapterError):
                source.fetch()
        opener.assert_not_called()

    @patch.dict("os.environ", DAILY_BOARD_URL=CHART)
    @patch("source.build_opener")
    def test_blocked_robots_stops_before_requesting_chart(self, opener):
        http = opener.return_value.open
        http.return_value = Response(ROBOTS, "User-agent: *\nDisallow: /cn/bangdan/*")
        with self.assertRaises(source.AdapterError):
            source.fetch()
        self.assertEqual([c.args[0].full_url for c in http.call_args_list], [ROBOTS])

    @patch.dict("os.environ", DAILY_BOARD_URL=CHART)
    @patch("source.build_opener")
    def test_allowed_single_page(self, opener):
        http = opener.return_value.open
        chart = ('<p>数据日期 1月1日 · 30部 热度单位：万</p>'
                 '<a href="/cn/bangdan/douyin?date=2023-12-31">前一天</a>'
                 '<table><tr>' + ''.join(f'<th>{h}</th>' for h in source.HEADER) + '</tr>')
        for n in range(1, 31):
            chart += (f'<tr><td>{n}</td><td><a href="/cn/bangdan/ju/id-{n}">作品{n}</a></td>'
                      '<td>123.5</td><td>—</td><td>漫剧</td><td>出品方</td></tr>')
        http.side_effect = [Response(ROBOTS, "User-agent: *\nAllow: /cn/"),
                            Response(CHART, chart + "</table>")]
        result, wait = source.fetch()
        self.assertEqual(wait, source.INTERVAL)
        self.assertEqual([c.args[0].full_url for c in http.call_args_list],
                         [ROBOTS, CHART])
        self.assertEqual(result["date"], "2024-01-01")
        self.assertEqual(result["rows"][0]["heat"], 1235000)
        self.assertEqual(result["rows"][0]["publisher"], "出品方")

    @patch("source.fetch")
    def test_failure_blocks_retry_and_preserves_last_result(self, fetch):
        with TemporaryDirectory() as folder:
            path = Path(folder)
            with patch.multiple(build, DOC=path/"brief.json", NEXT=path/".next-check"):
                old = json.dumps(build.summarize(fixture(), CHECKED))
                build.DOC.write_text(old, encoding="utf-8")
                fetch.side_effect = source.AdapterError("rate_limit", "limit", retry_after=180000)
                with patch("build.time.time", return_value=CHECKED.timestamp() + 86400) as now:
                    with self.assertRaises(source.AdapterError):
                        build.build()
                    self.assertEqual(int(build.NEXT.read_text()), now() + 180000)
                    build.build()
                    fetch.assert_called_once()
                self.assertEqual(build.DOC.read_text(encoding="utf-8"), old)
                with patch("build.local_chart", return_value=(dict(fixture(), date="2025-12-31"), CHECKED)):
                    with self.assertRaises(ValueError):
                        build.build(local=True)
                self.assertEqual(build.DOC.read_text(encoding="utf-8"), old)
