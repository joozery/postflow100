"""Browser walk-through of the running stack with seeded demo data.

    cd services && uv run python ../tests/e2e/smoke.py <screenshot-dir>
"""

import io
import re
import sys
import time
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SHOTS = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / ".tools" / "screenshots")
SHOTS.mkdir(parents=True, exist_ok=True)
WEB = "http://localhost:3100"
PASSWORD = re.search(r"password: (\S+)", (ROOT / ".demo-credentials").read_text()).group(1)
problems: list[str] = []

picture = io.BytesIO()
Image.new("RGB", (640, 480), "#0F766E").save(picture, "PNG")

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 900}, locale="th-TH")
    expect.set_options(timeout=20_000)
    page.on("console", lambda m: m.type == "error" and problems.append(f"{page.url}: {m.text}"))
    page.on("pageerror", lambda e: problems.append(f"{page.url}: {e}"))

    def shot(name: str) -> None:
        page.wait_for_load_state("networkidle", timeout=15_000)
        page.screenshot(path=SHOTS / f"{name}.png", full_page=True)

    page.goto(f"{WEB}/login")
    page.get_by_label("อีเมล").fill("owner@demo.example.com")
    page.get_by_label("รหัสผ่าน").fill(PASSWORD)
    page.get_by_role("button", name="เข้าสู่ระบบ").click()
    expect(page.get_by_role("heading", name="แดชบอร์ด")).to_be_visible()
    expect(page.get_by_text("อัปเดตสด")).to_be_visible()  # authenticated WebSocket
    print("ok sign-in, dashboard, websocket")

    title = f"บ้านทดสอบ {int(time.time())}"
    page.goto(f"{WEB}/properties/new")
    page.get_by_label("ชื่อประกาศ").fill(title)
    page.get_by_role("button", name="บันทึกฉบับร่าง").click()
    page.wait_for_url(re.compile(r"/properties/[0-9a-f]{24}$"))
    property_url = page.url
    page.get_by_label("รายละเอียด", exact=True).fill("ทดสอบผ่านเบราว์เซอร์")
    expect(page.get_by_text("บันทึกอัตโนมัติแล้ว")).to_be_visible()
    page.reload()
    expect(page.get_by_label("รายละเอียด", exact=True)).to_have_value("ทดสอบผ่านเบราว์เซอร์")
    print("ok draft and autosave")

    for field, choice in (("ประเภททรัพย์", "บ้านเดี่ยว"), ("ประเภทประกาศ", "ขาย")):
        page.get_by_role("combobox", name=field).click()
        page.get_by_role("option", name=choice, exact=True).click()
    expect(page.get_by_role("combobox", name="ประเภททรัพย์")).to_have_text("บ้านเดี่ยว")
    page.get_by_label("ราคาขาย (บาท)").fill("4500000")
    page.get_by_label("จังหวัด").fill("กรุงเทพมหานคร")
    page.get_by_label("อำเภอ/เขต").fill("บางนา")
    page.get_by_role("button", name="บันทึกและเปิดใช้งาน").click()
    expect(page.locator("main").get_by_role("link", name="เผยแพร่", exact=True)).to_be_visible()
    page.locator("input[type=file]").set_input_files(
        {"name": "house.png", "mimeType": "image/png", "buffer": picture.getvalue()})
    expect(page.get_by_alt_text("house.png")).to_be_visible()
    loaded = "() => document.querySelector('img[alt=\"house.png\"]').naturalWidth > 0"
    page.wait_for_function(loaded)
    shot("property")
    print("ok activate and image upload", property_url)

    def publish(account: str) -> None:
        page.goto(f"{WEB}/publishing/new?property={property_url.rsplit('/', 1)[1]}")
        next_button = page.get_by_role("button", name="ถัดไป")
        next_button.click()
        page.get_by_role("checkbox", name="Demo Website (simulated)").click()
        next_button.click()
        page.get_by_role("checkbox", name=account).click()
        next_button.click()
        next_button.click()
        page.get_by_role("button", name="ตรวจสอบก่อนเผยแพร่").click()
        expect(page.get_by_text("พร้อมเผยแพร่", exact=True)).to_be_visible()
        page.get_by_role("button", name="ยืนยันและเผยแพร่").click()

    publish("Demo – success")
    expect(page.get_by_role("cell", name="สำเร็จ")).to_be_visible(timeout=40_000)
    shot("wizard-monitor")
    with page.context.expect_page() as opened:
        page.get_by_role("link", name="เปิดประกาศ").click()
    expect(opened.value.get_by_text("DEMO / SIMULATED LISTING")).to_be_visible()
    opened.value.close()
    print("ok publish through Celery worker, demo listing URL")

    publish("Demo – OTP required")
    expect(page.get_by_role("cell", name="ต้องยืนยันตัวตน")).to_be_visible(timeout=40_000)
    page.get_by_role("button", name="ยืนยันแล้ว ทำต่อ").click()
    page.get_by_role("button", name="ยืนยัน", exact=True).click()
    expect(page.get_by_role("cell", name="สำเร็จ")).to_be_visible(timeout=40_000)
    print("ok verification pause and resume")

    page.goto(f"{WEB}/dashboard")
    expect(page.get_by_text(title).first).to_be_visible()
    time.sleep(1)
    shot("dashboard")

    pages = [
        "properties", "properties/drafts", "properties/categories", "properties/import",
        "publishing/queue", "publishing/scheduled", "publishing/published", "publishing/failed",
        "publishing/history", "integrations/websites", "integrations/accounts",
        "integrations/status", "analytics/publishing", "analytics/websites",
        "analytics/properties", "team", "subscription", "notifications", "activity",
        "settings", "admin",
    ]
    for path in pages:
        page.goto(f"{WEB}/{path}")
        expect(page.locator("main h1")).to_be_visible()
        page.wait_for_load_state("networkidle")
        if page.locator("main [role=alert]").count():
            problems.append(f"{path}: {page.locator('main [role=alert]').inner_text()}")
        if path in ("publishing/published", "admin", "subscription"):
            shot(path.replace("/", "-"))
    print(f"ok visited {len(pages)} pages")

    page.goto(f"{WEB}/properties")
    page.get_by_role("button", name="ภาษา").click()
    expect(page.get_by_role("heading", name="All Properties")).to_be_visible()
    page.set_viewport_size({"width": 390, "height": 844})
    shot("mobile-properties")
    width = page.evaluate("document.documentElement.scrollWidth")
    if width > 390:
        problems.append(f"mobile page scrolls sideways: {width}px")

    page.set_viewport_size({"width": 1440, "height": 900})
    page.get_by_role("button", name="Account").click()
    page.get_by_role("menuitem", name="Sign out").click()
    page.wait_for_url(re.compile("/login"))
    page.goto(f"{WEB}/dashboard")
    page.wait_for_url(re.compile("/login"))
    print("ok English, mobile width, sign-out")
    browser.close()

print("problems:", *problems[:15], sep="\n  ") if problems else print("no console errors")
sys.exit(1 if problems else 0)
