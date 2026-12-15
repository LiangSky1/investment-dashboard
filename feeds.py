"""按请求读取公开行情。无默认标的、启动任务或磁盘缓存。"""
import json
import math
import re
import time
from collections import OrderedDict
from datetime import datetime, timedelta, timezone
from http.client import HTTPException, HTTPSConnection
from threading import Lock
from urllib.parse import urlsplit


PATH = re.compile(r"/(q|minute|daily|series)/((?:sh|sz|f)[0-9]{6}|us[A-Z]{1,16}|XAUUSD)")
URLS = {
    "equity": "https://qt.gtimg.cn/q={code}",
    "fund": "https://fund.eastmoney.com/pingzhongdata/{code}.js",
    "minute": "https://web.ifzq.gtimg.cn/appstock/app/minute/query?code={code}",
    "us_minute": "https://web.ifzq.gtimg.cn/appstock/app/UsMinute/query?code={code}",
    "daily": "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param={code},day,,,100,",
    "series": "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param={code},day,,,640,",
    "backup": ("https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/"
               "CN_MarketData.getKLineData?symbol={code}&scale=240&ma=no&datalen=100"),
    "gold": "https://hq.sinajs.cn/list=hf_XAU",
    "gold_minute": ("https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20gold=/"
                    "GlobalFuturesService.getGlobalFuturesMinLine?symbol=XAU"),
}
MAX_BYTES = 8 * 1024 * 1024
CHINA_TIME = timezone(timedelta(hours=8))
ERRORS = (HTTPException, OSError, ValueError, TypeError, LookupError, OverflowError,
          AttributeError, RecursionError)
_cache = OrderedDict()
_lock = Lock()


class FeedError(Exception):
    """行情源不可用或未通过数据校验。"""


def parse_path(path):
    match = PATH.fullmatch(path)
    if not match:
        return None
    route, code = match.groups()
    if route in ("daily", "series") and not code.startswith(("sh", "sz")):
        return None
    if route == "minute" and code.startswith("f"):
        return None
    return route, code


def _fetch(endpoint, code=""):
    # 固定 HTTPS 地址，不接收用户提供的 URL，不跟随重定向。
    url = urlsplit(URLS[endpoint].format(code=code))
    target = url.path + ("?" + url.query if url.query else "")
    headers = {"User-Agent": "PortfolioDashboard/1.0"}
    if endpoint in ("gold", "gold_minute"):
        headers["Referer"] = "https://finance.sina.com.cn/"
    conn = HTTPSConnection(url.hostname, timeout=9)
    try:
        conn.request("GET", target, headers=headers)
        with conn.getresponse() as response:
            if response.status != 200:
                raise ValueError("行情源请求失败")
            data = response.read(MAX_BYTES + 1)
            if not data or len(data) > MAX_BYTES:
                raise ValueError("行情响应长度异常")
            return data
    finally:
        conn.close()


def _price(value):
    number = float(value)
    if isinstance(value, bool) or not math.isfinite(number) or number <= 0:
        raise ValueError("价格异常")
    return number


def _equity(code):
    fields = _fetch("equity", code).decode("gb18030").split("~")
    us = code.startswith("us")
    symbol = fields[2]
    # 美股指数可能带前导点，股票可能带交易所后缀。仅移除一处已知标记。
    if us and symbol.startswith("."):
        symbol = symbol[1:]
    elif us and symbol.endswith((".OQ", ".N", ".O", ".A", ".P")):
        symbol = symbol.rsplit(".", 1)[0]
    if symbol != code[2:]:
        raise ValueError("代码不匹配")
    fmt = "%Y-%m-%d %H:%M:%S" if us else "%Y%m%d%H%M%S"
    stamp = datetime.strptime(fields[30], fmt)
    return dict(name=fields[1], p=_price(fields[3]), prev=_price(fields[4]), pct=float(fields[32]),
                stamp=str(stamp), source="腾讯行情")


def _fund(code):
    text = _fetch("fund", code).decode("utf-8")

    def field(key):
        # 仅解析赋值右侧的 JSON 值，不执行响应中的脚本。
        match = re.search(r"\b" + key + r"\s*=\s*", text)
        if not match:
            raise ValueError("基金字段缺失")
        return json.JSONDecoder().raw_decode(text, match.end())[0]

    if field("fS_code") != code:
        raise ValueError("代码不匹配")
    rows = field("Data_netWorthTrend")[-60:]
    dates = [datetime.fromtimestamp(row["x"] / 1000, CHINA_TIME).date().isoformat() for row in rows]
    if dates != sorted(set(dates)):
        raise ValueError("净值日期异常")
    prices = [_price(row["y"]) for row in rows]
    return dict(name=field("fS_name"), p=prices[-1], pct=float(rows[-1]["equityReturn"]),
                stamp=dates[-1], history=prices, dates=dates, source="天天基金")


def _minute(code):
    endpoint = "us_minute" if code.startswith("us") else "minute"
    data = json.loads(_fetch(endpoint, code))["data"][code]["data"]
    day = datetime.strptime(data["date"], "%Y%m%d").date().isoformat()
    rows = [row.split() for row in data["data"]]
    labels = [datetime.strptime(row[0], "%H%M").strftime("%H:%M") for row in rows]
    return dict(stamp=day + " " + labels[-1], history=[_price(row[1]) for row in rows],
                dates=labels, source="腾讯行情")


def _gold(route):
    if route == "q":
        text = _fetch("gold").decode("gb18030").strip()
        if not text.startswith('var hq_str_hf_XAU="'):
            raise ValueError("代码不匹配")
        fields = text.split('"')[1].split(",")
        price, prev = _price(fields[0]), _price(fields[7])
        stamp = datetime.strptime(fields[12] + " " + fields[6], "%Y-%m-%d %H:%M:%S")
        return dict(name="国际黄金", p=price, prev=prev, pct=(price / prev - 1) * 100,
                    stamp=str(stamp), source="新浪财经")
    raw = _fetch("gold_minute")
    rows = json.loads(raw[raw.index(b"{"):raw.rindex(b"}") + 1])["minLine_1d"]
    times = [datetime.strptime(row[-1], "%Y-%m-%d %H:%M:%S") for row in rows]
    return dict(stamp=str(times[-1])[:16], history=[_price(row[-5]) for row in rows],
                dates=[d.strftime("%H:%M") for d in times], source="新浪财经")


def _days(endpoint, code):
    return json.loads(_fetch(endpoint, code))["data"][code]["day"]


def _day(value, previous):
    day = datetime.strptime(value, "%Y-%m-%d").date().isoformat()
    if day <= previous:
        raise ValueError("交易日重复或乱序")
    return day


def _series(code):
    dates, prices = [], []
    for row in _days("series", code)[-640:]:
        dates.append(_day(row[0], dates[-1] if dates else ""))
        prices.append(_price(row[2]))
    return dict(stamp=dates[-1], dates=dates, history=prices, source="腾讯行情")


def _bars(rows, source):
    bars = []
    for row in rows[-100:]:
        day = _day(row[0], bars[-1][0] if bars else "")
        opening, closing, high, low = map(_price, row[1:5])
        if not low <= min(opening, closing) <= max(opening, closing) <= high:
            raise ValueError("日 K 高低价异常")
        bars.append([day, opening, closing, high, low])
    return dict(stamp=bars[-1][0], bars=bars, source=source)


def _daily(code):
    try:
        return _bars(_days("daily", code), "腾讯行情")
    except ERRORS:
        rows = json.loads(_fetch("backup", code))
        return _bars([[r["day"], r["open"], r["close"], r["high"], r["low"]] for r in rows],
                     "新浪财经")


def _query(route, code):
    if route == "series":
        return _series(code)
    if route == "daily":
        return _daily(code)
    if code == "XAUUSD":
        return _gold(route)
    if route == "minute":
        return _minute(code)
    if code.startswith("f"):
        return _fund(code[1:])
    return _equity(code)


def lookup(route, code):
    key = (route, code)
    if parse_path(f"/{route}/{code}") != key:
        raise FeedError("无效查询")
    ttl = 600 if code.startswith("f") else {"q": 4, "minute": 45, "daily": 45, "series": 300}[route]
    with _lock:
        cached = _cache.get(key)
        if cached and time.monotonic() - cached[0] < ttl:
            return cached[1]
    try:
        result = _query(route, code)
        if route == "q" and (not isinstance(result["name"], str) or not result["name"].strip()):
            raise ValueError("名称缺失")
        if route != "series":
            result["fetched"] = int(time.time() * 1000)
        json.dumps(result, allow_nan=False)
    except ERRORS as error:
        raise FeedError("行情暂不可用") from error
    with _lock:
        old = _cache.get(key)
        if old and result["stamp"] < old[1]["stamp"]:
            raise FeedError("行情时间倒退")
        _cache[key] = (time.monotonic(), result)
        _cache.move_to_end(key)
        if len(_cache) > 128:
            _cache.popitem(last=False)
    return result
