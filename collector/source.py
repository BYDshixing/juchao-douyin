"""Read just the public daily chart, checking site rules first. No credentials."""
from contextlib import closing
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from email.utils import parsedate_to_datetime
from fnmatch import fnmatchcase
import gzip
from html.parser import HTMLParser
from http.client import HTTPException
import io
import math
import os
import re
import time
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
import unicodedata
import zlib


PATH = "/cn/bangdan/douyin"
# Hourly workflow runs can start a few minutes late. Longer site delays win.
INTERVAL = 45 * 60
LIMIT = 2 * 1024 * 1024
HEADER = ["#", "剧目", "抖音热度", "跨日涨跌", "体裁", "出品方"]
INVALID = "日榜格式变化或数据不完整，已跳过本次更新。"


class PublicError(ValueError):
    def __init__(self, message=INVALID, cooldown=INTERVAL):
        super().__init__(message)
        self.cooldown = max(INTERVAL, cooldown)


class _Chart(HTMLParser):
    """Keep only visible chart fields and the data date. Ignore scripts, descriptions and images."""

    def __init__(self, with_publisher=False):
        super().__init__()
        self.with_publisher = with_publisher
        self.ignore = False
        self.started = self.finished = False
        self.in_cell = self.in_title = False
        self.leading = []
        self.dates = []
        self.cells = None
        self.header = None
        self.entries = []

    def handle_starttag(self, tag, attrs):
        if self.finished:
            return
        if tag in ("style", "script"):
            self.ignore = True
        if self.ignore:
            return
        if tag == "table":
            if self.started:
                raise PublicError()
            self.started = True
        if not self.started:
            if tag == "a":
                link = dict(attrs).get("href") or ""
                match = re.fullmatch(r"/cn/bangdan/douyin\?date=(\d{4}-\d{2}-\d{2})", link)
                if match:
                    self.dates.append(date.fromisoformat(match[1]))
            return
        if tag == "tr":
            self.cells = []
            self.slug = None
        elif tag in ("th", "td") and self.cells is not None:
            self.cells.append("")
            self.in_cell = True
        elif tag == "a" and self.in_cell and self.header and len(self.cells) == 2:
            link = dict(attrs).get("href") or ""
            match = re.fullmatch(r"/cn/bangdan/ju/([a-z0-9-]{1,256})", link)
            if not match or self.slug:
                raise PublicError()
            self.slug = match[1]
            self.in_title = True

    def handle_data(self, text):
        if self.ignore or self.finished:
            return
        if not self.started:
            self.leading.append(text)
        elif self.in_cell and (not self.header or len(self.cells) in (1, 3, 4, 5) or self.in_title
                               or (self.with_publisher and len(self.cells) == 6)):
            self.cells[-1] += text

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.ignore = False
        if self.ignore or self.finished or not self.started:
            return
        if tag == "a":
            self.in_title = False
        elif tag in ("td", "th"):
            self.in_cell = False
        elif tag == "tr":
            if not self.cells or len(self.cells) != len(HEADER):
                raise PublicError()
            cells = [v.strip() for v in self.cells]
            if not self.header:
                if cells != HEADER:
                    raise PublicError()
                self.header = cells
            else:
                rank, title, heat, change, genre, publisher = cells
                if not self.slug or not title or len(title) > 512 or rank != str(len(self.entries) + 1):
                    raise PublicError()
                if heat in ("—", "--", ""):
                    value = None
                elif re.fullmatch(r"(?:[0-9]{1,9}|[0-9]{1,3}(?:,[0-9]{3}){1,2})(?:\.[0-9]{1,4})?", heat):
                    # The visible heading explicitly labels these as heat in ten-thousands.
                    value = int(Decimal(heat.replace(",", "")) * 10000)
                else:
                    raise PublicError()
                entry = {
                    "id": "djgc:" + self.slug, "rank": int(rank), "title": title,
                    "tags": [genre] if genre not in ("", "—", "未分类") else [], "heat": value,
                }
                # A dash has no defined direction. Only a full arrow and a positive
                # distance give a prior position in the monitored top 100.
                arrow = re.fullmatch(r"([↑↓])\s*([1-9][0-9]?)", change)
                if arrow and entry["rank"] <= 100:
                    delta = int(arrow[2]) if arrow[1] == "↑" else -int(arrow[2])
                    prior = entry["rank"] + delta
                    if 1 <= prior <= 100:
                        entry["previous_rank"] = prior
                if self.with_publisher and publisher not in ("", "—", "--") and len(publisher) <= 100:
                    entry["publisher"] = publisher
                self.entries.append(entry)
            self.cells = None
        elif tag == "table":
            self.finished = True


def parse(html, *, with_publisher=False):
    parser = _Chart(with_publisher)
    try:
        parser.feed(html)
        parser.close()
        heading = "".join("".join(parser.leading).split())
        summary = re.search(r"数据日期(\d{1,2})月(\d{1,2})日·(\d{1,3})部", heading)
        if (not summary or not parser.finished or not parser.dates
                or "热度单位：万" not in heading or len(parser.entries) != int(summary[3])
                or not 1 <= len(parser.entries) <= 100
                or len({r["id"] for r in parser.entries}) != len(parser.entries)):
            raise PublicError()
        # The current tab has only month/day. Historical tab links include the year.
        previous = max(parser.dates)
        month, day = int(summary[1]), int(summary[2])
        year = previous.year + int((month, day) < (previous.month, previous.day))
        edition = date(year, month, day)
        today = datetime.now(timezone(timedelta(hours=8))).date()
        if not 0 <= (edition - previous).days <= 30 or edition > today:
            raise PublicError()
        return {"date": edition.isoformat(), "rows": parser.entries}
    except (ValueError, OverflowError, AssertionError) as exc:
        raise PublicError() from exc

PRODUCT = "LocalDramaMonitor"
ROBOTS_LIMIT = 512 * 1024


class AdapterError(Exception):
    def __init__(self, code, message, *, retry_after):
        super().__init__(message)
        self.code = code
        self.retry_after = retry_after


def _wait(headers):
    delay = headers.get("Retry-After", "").strip()
    seconds = 0
    if re.fullmatch(r"[0-9]{1,10}", delay):
        seconds = int(delay)
    elif delay:
        try:
            seconds = math.ceil(parsedate_to_datetime(delay).timestamp() - time.time())
        except (TypeError, ValueError, OverflowError):
            pass
    cache = re.findall(r"(?:s-maxage|max-age)\s*=\s*(\d{1,10})", headers.get("Cache-Control", ""), re.I)
    return max(0, seconds, *(int(age) for age in cache))


def comic_format(value):
    """Recognize exact format names only. No matching on titles or descriptions."""
    if not isinstance(value, str):
        return None
    label = "".join(unicodedata.normalize("NFKC", value).lower().split())
    if label in ("ai漫剧", "ai动态漫", "ai2d动态漫", "ai3d动态漫", "ai_comic"):
        return "ai_comic"
    if label in ("漫剧", "动态漫", "2d动态漫", "3d动态漫", "2d漫", "3d漫", "comic"):
        return "comic"
    return None


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def _denied():
    raise AdapterError("robots", "未能确认 robots.txt 允许读取抖音日榜，已停止本次访问。",
                       retry_after=INTERVAL)


def _policy(text):
    """Combine every matching group, then apply the longest path match to this one URL."""
    groups = []
    agents, rules = [], []
    for line in text.splitlines():
        line = line.partition("#")[0].strip()
        if not line:
            continue
        field, sep, value = line.partition(":")
        field, value = field.strip().lower(), value.strip()
        if not sep or field.startswith("<"):
            _denied()
        if field == "user-agent":
            if rules:
                groups.append((agents, rules))
                agents, rules = [], []
            if not value:
                _denied()
            agents.append(value.casefold())
        elif field in ("allow", "disallow", "crawl-delay", "request-rate"):
            if not agents:
                _denied()
            rules.append((field, value))
    if agents:
        groups.append((agents, rules))
    if not groups:
        _denied()
    specific = [rules for agents, rules in groups if PRODUCT.casefold() in agents]
    relevant = specific or [rules for agents, rules in groups if "*" in agents]
    delay, match = 0, (-1, True)
    for rules in relevant:
        for field, value in rules:
            if field == "crawl-delay":
                if not re.fullmatch(r"\d{1,9}(?:\.\d{1,6})?", value):
                    _denied()
                delay = max(delay, math.ceil(float(value)))
            elif field == "request-rate":
                rate = re.fullmatch(r"([1-9]\d{0,8})\s*/\s*([1-9]\d{0,8})", value)
                if not rate:
                    _denied()
                delay = max(delay, math.ceil(int(rate[2]) / int(rate[1])))
            elif value:
                # Only '*' and a final '$' are special in a robots path. The
                # target path has no query or brackets, so those cannot match.
                path = unquote(value)
                if not path.startswith(("/", "*")):
                    _denied()
                literal = path.removesuffix("$")
                if any(c in literal for c in "?[]"):
                    continue
                if len(literal.replace("*", "")) > len(PATH):
                    continue
                pattern = literal if path.endswith("$") else literal + "*"
                if fnmatchcase(PATH, pattern):
                    match = max(match, (len(literal.replace("*", "")), field == "allow"))
    if not match[1]:
        _denied()
    return delay


def _get(opener, url, mime, cap):
    """Accept a bounded, non-redirected successful response. Never log HTML."""
    request = Request(url, headers={"User-Agent": PRODUCT + "/2.0",
                                   "Accept": mime, "Accept-Encoding": "gzip"})
    pause = INTERVAL
    try:
        with opener.open(request, timeout=20) as response:
            headers = response.headers
            pause = max(pause, _wait(headers))
            if headers.get("Retry-After"):
                raise AdapterError("rate_limit", "来源要求延迟访问，已保留上次日榜。", retry_after=pause)
            if (response.status != 200 or response.geturl() != url
                    or headers.get("Content-Type", "").split(";")[0].strip().lower() != mime):
                raise ValueError
            body = response.read(cap + 1)
            size = headers.get("Content-Length")
            if len(body) > cap or (size is not None and int(size) != len(body)):
                raise ValueError
            encoding = headers.get("Content-Encoding", "").lower()
            if encoding == "gzip":
                with gzip.GzipFile(fileobj=io.BytesIO(body)) as stream:
                    body = stream.read(cap + 1)
            elif encoding not in ("identity", ""):
                raise ValueError
            if len(body) > cap:
                raise ValueError
            return body.decode("utf-8-sig"), pause
    except HTTPError as exc:
        with closing(exc):
            pause = max(pause, _wait(exc.headers or {}))
            if exc.code == 429:
                raise AdapterError("rate_limit", "来源限流，已延后检查。", retry_after=pause) from None
            raise AdapterError("http_error", f"日榜来源返回 HTTP {exc.code}，已停止访问。",
                               retry_after=pause) from None
    except (ValueError, HTTPException, EOFError, zlib.error, gzip.BadGzipFile):
        raise AdapterError("invalid_data", "日榜页面或访问规则未完整返回。", retry_after=pause) from None
    except OSError as exc:
        if isinstance(exc, TimeoutError) or isinstance(exc, URLError) and isinstance(exc.reason, TimeoutError):
            raise AdapterError("timeout", "读取日榜来源超时。", retry_after=pause) from None
        raise AdapterError("network", "暂时无法连接日榜来源。", retry_after=pause) from None


def chart_url():
    url = os.environ.get("DAILY_BOARD_URL", "").strip()
    if not re.fullmatch(r"https://(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,63}" + re.escape(PATH), url):
        raise AdapterError("invalid_data", "日榜地址未配置或格式错误。", retry_after=INTERVAL)
    return url


def fetch():
    """One fixed session, no redirect or automatic retries."""
    chart = chart_url()
    robots = urlsplit(chart)._replace(path="/robots.txt").geturl()
    opener = build_opener(_NoRedirect())
    text, pause = _get(opener, robots, "text/plain", ROBOTS_LIMIT)
    try:
        delay = _policy(text)
        if delay > 5:
            raise AdapterError("rate_limit", "来源要求较长间隔，已跳过读取。",
                               retry_after=max(pause, delay))
        if delay:
            time.sleep(delay)
        html, wait = _get(opener, chart, "text/html", LIMIT)
        pause = max(pause, wait)
        return parse(html, with_publisher=True), pause
    except AdapterError as exc:
        exc.retry_after = max(pause, exc.retry_after)
        raise
    except (PublicError, KeyError, TypeError, IndexError):
        raise AdapterError("invalid_data", "榜单未能完整解析，已保留上期数据。",
                           retry_after=pause) from None
