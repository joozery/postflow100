"""The PDF report of published listings, printed by the Chromium that also posts listings.

Chromium breaks Thai lines correctly, and the font comes with us: the server has none.
"""

import asyncio
import base64
import io
import logging
from datetime import UTC, datetime, timedelta, timezone
from functools import lru_cache
from html import escape
from pathlib import Path
from typing import Any

from PIL import Image, ImageStat

from app.services.storage import get_storage
from automation.browser.manager import isolated_context

logger = logging.getLogger(__name__)
ASSETS = Path(__file__).resolve().parents[1] / "assets"
BANGKOK = timezone(timedelta(hours=7))
MAX_PROPERTIES = 200
# Chromium needs about 200 MB, so reports are printed one after another.
_printing = asyncio.Semaphore(1)

TEXT: dict[str, dict[str, Any]] = {
    "th": {
        "title": "รายงานการลงประกาศ", "made": "ออกรายงานเมื่อ", "properties": "ทรัพย์",
        "listings": "ประกาศที่ออนไลน์", "websites": "เว็บไซต์", "website": "เว็บไซต์",
        "link": "ลิงก์ประกาศ", "published": "ลงประกาศเมื่อ", "renewed": "ดันล่าสุด",
        "code": "รหัส", "on": "ลงแล้ว {n} เว็บ", "month": "/เดือน", "page": "หน้า",
        "cut": "รายงานนี้แสดง {n} ทรัพย์ล่าสุดจากทั้งหมด {total} ทรัพย์",
        "months": "ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.", "era": 543,
    },
    "en": {
        "title": "Published listings report", "made": "Created", "properties": "Properties",
        "listings": "Live listings", "websites": "Websites", "website": "Website",
        "link": "Listing link", "published": "Published", "renewed": "Last renewed",
        "code": "Code", "on": "On {n} websites", "month": "/month", "page": "Page",
        "cut": "This report shows the latest {n} of {total} properties",
        "months": "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec", "era": 0,
    },
}

STYLE = """
@font-face { font-family: Thai; font-weight: 100 900; src: url(data:font/ttf;base64,%s) }
@page { size: A4; margin: 14mm 14mm 16mm;
  @bottom-left { content: "100Web"; font: 8pt Thai; color: #64748b }
  @bottom-right { content: "%s " counter(page) " / " counter(pages);
    font: 8pt Thai; color: #64748b } }
* { box-sizing: border-box; margin: 0 }
body { font: 9.5pt/1.5 Thai; color: #0f172a; -webkit-print-color-adjust: exact }
header { display: flex; justify-content: space-between; align-items: center; gap: 8mm;
  padding: 6mm 7mm; border-radius: 3mm; color: white;
  background: linear-gradient(100deg, #091426, #143764) }
header img { width: 34mm }
header div { text-align: right }
.customer-logo { display: flex; align-items: center; justify-content: center; width: 46mm;
  height: 24mm; flex: none; padding: 2mm; border-radius: 2mm; background: white }
.customer-logo.dark { background: #143764 }
header .customer-logo img { width: auto; height: auto; max-width: 42mm; max-height: 20mm;
  object-fit: contain }
header .powered img { width: 18mm; height: auto }
h1 { font-size: 15pt; line-height: 1.35 }
header p { color: #bfdbfe }
dl { display: flex; margin: 5mm 0 7mm; border: 1px solid #e2e8f0; border-radius: 2mm }
dl div { flex: 1; padding: 3mm 5mm }
dl div + div { border-left: 1px solid #e2e8f0 }
dt, .muted { color: #64748b; font-size: 8.5pt }
dd { font-size: 16pt; font-weight: 600; line-height: 1.3 }
section { margin-bottom: 8mm }
.home { display: flex; gap: 4mm; align-items: center; margin-bottom: 3mm; break-inside: avoid;
  break-after: avoid }
.home img { width: 27mm; height: 20mm; object-fit: cover; border-radius: 1.5mm; flex: none }
.home div { flex: 1; min-width: 0 }
h2 { font-size: 11.5pt; line-height: 1.45 }
.count { flex: none; color: #15803d; background: #f0fdf4; border: 1px solid #bbf7d0;
  border-radius: 1mm; padding: .5mm 2mm; font-size: 8.5pt; font-weight: 600 }
table { width: 100%%; border-collapse: collapse; table-layout: fixed }
th { text-align: left; font-size: 8.5pt; font-weight: 500; color: #64748b; background: #f8fafc }
th, td { padding: 1.7mm 2mm; border-bottom: 1px solid #e2e8f0; vertical-align: top }
tr { break-inside: avoid }
td a { color: #1d4ed8; overflow-wrap: anywhere; text-decoration: none }
td { font-size: 8.5pt }
"""


@lru_cache
def _asset(name: str) -> str:
    return base64.b64encode((ASSETS / name).read_bytes()).decode()


def _date(value: datetime | None, text: dict, time: bool = False) -> str:
    if not value:
        return "–"
    local = (value if value.tzinfo else value.replace(tzinfo=UTC)).astimezone(BANGKOK)
    month = text["months"].split()[local.month - 1]
    return f"{local.day} {month} {local.year + text['era']}" + (f" {local:%H:%M}" if time else "")


def _thumbnail(data: bytes) -> str:
    with Image.open(io.BytesIO(data)) as source:
        source.draft("RGB", (640, 480))
        small = source.convert("RGB")
        small.thumbnail((480, 480))
        out = io.BytesIO()
        small.save(out, "JPEG", quality=80)
    return "data:image/jpeg;base64," + base64.b64encode(out.getvalue()).decode()


def _brand_logo(data: bytes) -> tuple[str, bool]:
    """Re-encode the uploaded image so PDFs never embed active or malformed content.

    Also says whether the logo is so light that it would vanish on a white box.
    """
    with Image.open(io.BytesIO(data)) as source:
        image = source.convert("RGBA")
        image.thumbnail((900, 360))
        alpha = image.getchannel("A")
        see_through = any(alpha.histogram()[:128])
        solid = alpha.point(lambda a: 255 if a >= 128 else 0)
        light = see_through and ImageStat.Stat(image.convert("L"), solid).mean[0] > 200
        out = io.BytesIO()
        image.save(out, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(out.getvalue()).decode(), light


async def _photo(key: str | None) -> str:
    if not key:
        return ""
    try:
        data = await asyncio.wait_for(get_storage().get(key), 15)
        return f'<img src="{await asyncio.to_thread(_thumbnail, data)}">'
    except Exception:  # a missing or broken photo must not cost the user the report
        return ""


def _row(listing: dict, text: dict) -> str:
    url = str(listing.get("url") or "")
    link = "–"
    if url.startswith("http"):
        link = f'<a href="{escape(url)}">{escape(listing["shownUrl"])}</a>'
    return (f"<tr><td>{escape(listing['websiteName'])}</td><td>{link}</td>"
            f"<td>{_date(listing['publishedAt'], text)}</td>"
            f"<td>{_date(listing.get('renewedAt'), text)}</td></tr>")


def _section(group: dict, photo: str, text: dict) -> str:
    place = ", ".join(p for p in (group["district"], group["province"]) if p)
    price = f"฿{group['price']:,.0f}" if group["price"] else ""
    if price and group["listingType"] == "rent":
        price += text["month"]
    facts = " · ".join(escape(f) for f in (f"{text['code']} {group['code']}", price, place) if f)
    return f"""<section><div class="home">{photo}<div><h2>{escape(group["title"] or "–")}</h2>
      <p class="muted">{facts}</p></div>
      <span class="count">{text["on"].format(n=len({r["websiteKey"] for r in group["listings"]}))}
      </span></div>
      <table><colgroup><col style="width:38mm"><col><col style="width:25mm">
      <col style="width:25mm"></colgroup>
      <thead><tr><th>{text["website"]}</th><th>{text["link"]}</th><th>{text["published"]}</th>
      <th>{text["renewed"]}</th></tr></thead>
      <tbody>{"".join(_row(r, text) for r in group["listings"])}</tbody></table></section>"""


async def build_html(
    groups: list[dict], total: int, organization: str, lang: str,
    organization_logo_key: str | None = None,
) -> str:
    text = TEXT[lang]
    photos = []
    for start in range(0, len(groups), 8):
        photos += await asyncio.gather(*(_photo(g["coverKey"]) for g in groups[start:start + 8]))
    listings = [r for g in groups for r in g["listings"]]
    totals = [(text["properties"], len(groups)), (text["listings"], len(listings)),
              (text["websites"], len({r["websiteKey"] for r in listings}))]
    cut = text["cut"].format(n=len(groups), total=total) if total > len(groups) else ""
    ours = f'<img src="data:image/png;base64,{_asset("logo-white.png")}">'
    logo, logo_class, powered = ours, "customer-logo dark", ""
    if organization_logo_key:
        try:
            raw_logo = await asyncio.wait_for(get_storage().get(organization_logo_key), 15)
            source, light = await asyncio.to_thread(_brand_logo, raw_logo)
            logo, powered = f'<img src="{source}">', f'<p class="powered">{ours}</p>'
            logo_class = "customer-logo dark" if light else "customer-logo"
        except Exception:  # a missing or broken logo must not cost the user the report
            logger.warning("The report logo could not be read", exc_info=True)
    return f"""<!doctype html><html lang="{lang}"><meta charset="utf-8">
      <title>{text["title"]}</title>
      <style>{STYLE % (_asset("NotoSansThai.ttf"), text["page"])}</style>
      <header><div class="{logo_class}">{logo}</div>
      <div>{powered}<h1>{text["title"]}</h1><p>{escape(organization)}</p>
      <p>{text["made"]} {_date(datetime.now(UTC), text, time=True)}</p></div></header>
      <dl>{"".join(f"<div><dt>{k}</dt><dd>{v:,}</dd></div>" for k, v in totals)}</dl>
      {f'<p class="muted">{cut}</p>' if cut else ""}
      {"".join(_section(g, p, text) for g, p in zip(groups, photos, strict=True))}</html>"""


async def pdf(html: str) -> bytes:
    async with _printing, isolated_context(timeout_ms=60_000) as context:
        # Everything is inside the document; nothing a user typed may load anything.
        await context.set_offline(True)
        page = await context.new_page()
        await page.set_content(html)
        await page.evaluate("() => document.fonts.ready.then(() => null)")
        return await page.pdf(prefer_css_page_size=True, print_background=True)
