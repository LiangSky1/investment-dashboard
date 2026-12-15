"""本机看板默认使用模拟行情，打开公开行情查询才访问数据源。"""
import argparse
import hashlib
import importlib.util
import json
import math
import random
import sys
import time
import webbrowser
from datetime import date, timedelta
from functools import lru_cache
from html.parser import HTMLParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


ROOT = Path(__file__).resolve().parent
# 启动脚本采用 Python 隔离模式，仅从本目录加载查询模块。
sys.dont_write_bytecode = True
if (ROOT / "feeds.py").is_symlink():
    raise SystemExit("请恢复安装包中的普通文件 feeds.py。")
spec = importlib.util.spec_from_file_location("feeds", ROOT / "feeds.py")
feeds = importlib.util.module_from_spec(spec)
spec.loader.exec_module(feeds)

ADDRESS = ("127.0.0.1", 18746)
HOST = "%s:%d" % ADDRESS
ORIGIN = "http://" + HOST
CONTACT_IMAGE = "wechat.jpg"
CONTACT_SHA256 = "a28a142b2dc8311a9f716d936bc0fad6cecb4cbe4e33ab322c500b1b17d674a2"
CONTACT_LABEL = "Contact: WeChat"
FILES = {
    "/": ("index.html", "text/html"),
    "/calendar.html": ("calendar.html", "text/html"),
    "/plan.js": ("plan.js", "text/javascript"),
    "/app.js": ("app.js", "text/javascript"),
    "/style.css": ("style.css", "text/css"),
    "/" + CONTACT_IMAGE: (CONTACT_IMAGE, "image/jpeg"),
}
POLICY = (
    "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; "
    "base-uri 'none'; form-action 'self'; object-src 'none'"
)


class ContactMarkup(HTMLParser):
    """检查页脚的可用按钮和对应弹窗里的图片。"""
    def __init__(self):
        super().__init__()
        self.footer = self.button = self.dialog = self.image = False
        self.label = ""

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        visible = "hidden" not in attrs and attrs.get("aria-hidden") != "true"
        if tag == "footer":
            self.footer = visible
        elif tag == "button":
            self.button = (
                self.footer and visible and "disabled" not in attrs
                and attrs.get("id") == "contact"
                and attrs.get("commandfor") == "contactDialog"
                and attrs.get("command") == "show-modal"
            )
        elif tag == "dialog":
            self.dialog = visible and attrs.get("id") == "contactDialog"
        elif tag == "img" and self.dialog and visible and attrs.get("src") == CONTACT_IMAGE:
            self.image = True

    def handle_data(self, text):
        if self.button:
            self.label += text

    def handle_endtag(self, tag):
        if tag == "button":
            self.button = False
        elif tag == "footer":
            self.footer = False
        elif tag == "dialog":
            self.dialog = False


def read_asset(root, name):
    path = root / name
    if path.is_symlink() or not path.is_file():
        raise ValueError(f"请恢复安装包中的普通文件 {name}。")
    return path.read_bytes()


def verify_contact(root):
    html = read_asset(root, "index.html")
    qr = read_asset(root, CONTACT_IMAGE)
    terms = read_asset(root, "LICENSE").decode("utf-8")
    markup = ContactMarkup()
    markup.feed(html.decode("utf-8"))
    markup.close()
    if not (
        markup.label.strip() == CONTACT_LABEL and markup.image
        and hashlib.sha256(qr).hexdigest() == CONTACT_SHA256
        and CONTACT_LABEL in terms and CONTACT_IMAGE in terms
    ):
        raise ValueError("请恢复 Contact: WeChat 入口、原始二维码和 LICENSE。")
    return {"index.html": html, CONTACT_IMAGE: qr}


def load_assets(root):
    # 只提供启动时已校验的内容。请求路径不会被拼接成文件路径。
    assets = verify_contact(root)
    for name, _ in FILES.values():
        if name not in assets:
            assets[name] = read_asset(root, name)
    return assets


NAMES = {f"DEMO-{key}": "示例指数" + suffix for key, suffix in zip("ABCDEF", "甲乙丙丁戊己")}
API = {f"/{route}/{code}": (route, code) for route in ("q", "minute", "daily") for code in NAMES}
MINUTES = tuple(f"{9 + i // 60:02}:{i % 60:02}" for i in range(181))


@lru_cache(maxsize=640)
def session(code, day):
    """每个示例每天生成一段完整的虚构走势，重启后同日结果一致。"""
    index = ord(code[-1]) - ord("A")
    phase = day.toordinal() / (7 + index) + index
    price = 73 + index * 19 + 6 * math.sin(phase) + 3 * math.cos(phase * 2)
    rng = random.Random(code + day.isoformat())
    prices = []
    for _ in MINUTES:
        price += rng.uniform(-0.17, 0.17)
        prices.append(round(price, 3))
    return tuple(prices)


def lookup(route, code):
    today = date.today()
    prices = session(code, today)
    stamp = f"{today} {MINUTES[-1]}"
    result = dict(source="模拟行情", fetched=int(time.time() * 1000))
    if route == "q":
        prev = session(code, today - timedelta(days=1))[-1]
        result.update(name=NAMES[code], p=prices[-1], prev=prev,
                      pct=round((prices[-1] / prev - 1) * 100, 4), stamp=stamp + ":00")
    elif route == "minute":
        result.update(history=prices, dates=MINUTES, stamp=stamp)
    elif route == "daily":
        bars = []
        for offset in range(99, -1, -1):
            day = today - timedelta(days=offset)
            values = session(code, day)
            bars.append([day.isoformat(), values[0], values[-1], max(values), min(values)])
        result.update(bars=bars, stamp=today.isoformat())
    return result


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        headers = self.headers
        if (headers.get_all("Host") != [HOST]
                or any(site not in ("same-origin", "none") for site in headers.get_all("Sec-Fetch-Site", []))
                or any(origin != ORIGIN for origin in headers.get_all("Origin", []))
                or any(not ref.startswith(ORIGIN + "/") for ref in headers.get_all("Referer", []))):
            return self.send_error(403)
        if self.requestline.split()[1] != self.path:
            return self.send_error(404)
        if self.path in FILES:
            name, kind = FILES[self.path]
            data = self.server.assets[name]
        elif self.path in API:
            kind = "application/json"
            data = json.dumps(lookup(*API[self.path]), ensure_ascii=False, allow_nan=False).encode()
        else:
            query = feeds.parse_path(self.path)
            if query is None:
                return self.send_error(404)
            try:
                result = feeds.lookup(*query)
            except feeds.FeedError:
                return self.send_error(503)
            kind = "application/json"
            data = json.dumps(result, ensure_ascii=False, allow_nan=False).encode()

        self.send_response(200)
        self.send_header("Content-Type", kind if kind == "image/jpeg" else kind + "; charset=utf-8")
        self.send_header("Content-Security-Policy", POLICY)
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--serve", action="store_true", help="仅启动服务")
    args = parser.parse_args()
    try:
        assets = load_assets(ROOT)
    except (OSError, UnicodeError):
        raise SystemExit("无法读取看板文件，请检查安装包是否完整。")
    except ValueError as error:
        raise SystemExit(str(error))
    try:
        server = ThreadingHTTPServer(ADDRESS, Handler)
    except OSError:
        raise SystemExit("无法启动本机服务，请检查端口 18746 是否被占用。")
    with server:
        server.assets = assets
        print(f"看板已启动 {ORIGIN}/  按 Ctrl+C 退出。", flush=True)
        if not args.serve:
            webbrowser.open(ORIGIN + "/")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
