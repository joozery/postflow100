"""siamadvisor.com, a web board -- TRIAL: filled, but no real submission is confirmed.

Text only: the board takes no photo files. Its rules forbid phone numbers, LINE names and
leading symbols in the title; they are allowed in the text.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

RECIPE = SiteRecipe(
    key="siamadvisor.com", name="SiamAdvisor (ทดลอง · ไม่มีรูป)", trial=True, match_title=True,
    required=("description",),
    login_url="https://www.siamadvisor.com/topic/ucp.php?mode=login",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href*='mode=logout']",
    new_listing_url="https://www.siamadvisor.com/topic/posting.php?mode=post&f=15",
    fields=(
        F("[name=subject]", "title", max_length=120,
          # Leading symbols, phone numbers and LINE names.
          remove=r"^[^\w\u0E00-\u0E7F]+|(?:\+66|\b0)[\d\s.-]{7,}\d|(?i:line|ไลน์)\s*(?i:id)?\s*[:@]\s*\S+"),
        F("#message", "description"),
    ),
    hide_selector=".cc-window, #footer_bar",  # the cookie notice
    submit_selector="input[name=post]", pause_ms=4000,
    success_selector="",  # unknown until a real submission
    my_listings_url="https://www.siamadvisor.com/property/",  # newest topics first
    listing_link_selector="a[href*='viewtopic.php?t=']",
    id_pattern=r"[?&]t=(\d+)",
)
