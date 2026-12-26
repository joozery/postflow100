"""Open a visible browser, let a person sign in and walk to a form, and note its fields.

Only the structure is recorded (names, labels, options, button texts), never what was typed.
Close the window when done.

    cd services && uv run python ../scripts/inspect_site.py https://www.renthub.in.th
"""

import json
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import Error, sync_playwright

READ = """() => {
  const text = e => (e?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 80);
  const fields = [...document.querySelectorAll('input, select, textarea, [contenteditable=true]')]
    .filter(e => e.type !== 'hidden')
    .map(e => ({tag: e.tagName.toLowerCase(), type: e.type || '', id: e.id, name: e.name || '',
      placeholder: e.placeholder || '', label: text(e.labels?.[0]), accept: e.accept || '',
      options: e.tagName !== 'SELECT' ? []
        : [...e.options].slice(0, 100).map(o => [o.value, o.text])}));
  const buttons = [...document.querySelectorAll('button, [type=submit], [role=button]')]
    .map(e => ({id: e.id, text: text(e)})).filter(b => b.text).slice(0, 60);
  const headings = [...document.querySelectorAll('h1,h2,h3')].map(text).slice(0, 20);
  return {fields, buttons, headings};
}"""


def main(start: str) -> None:
    site = urlsplit(start).hostname or "site"
    out = Path(__file__).resolve().parents[1] / ".tools" / "inspect" / f"{site}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    seen: dict[str, dict] = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(headless="--headless" in sys.argv)
        context = browser.new_context(no_viewport="--headless" not in sys.argv)
        context.new_page().goto(start, wait_until="domcontentloaded", timeout=60_000)
        while context.pages:
            try:
                for page in context.pages:
                    found = page.evaluate(READ)
                    if found["fields"]:
                        # Path only: query strings can carry tokens.
                        address = urlsplit(page.url)
                        key = f"{address.hostname}{address.path} ({len(found['fields'])})"
                        seen[key] = found
                out.write_text(json.dumps(seen, ensure_ascii=False, indent=1))
                if "--headless" in sys.argv:
                    break
                context.pages[0].wait_for_timeout(1500)
            except (Error, IndexError):
                if not browser.is_connected() or not context.pages:
                    break  # the window was closed
                context.pages[0].wait_for_timeout(1000)  # a page was still loading
    print(f"noted {len(seen)} pages -> {out}")


main(sys.argv[1])
