"""board.rakpaktai.com (a forum) -- TRIAL: filled, but no real submission is confirmed.

Text only: the forum takes pictures as links. Listings go to the open market board.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

RECIPE = SiteRecipe(
    key="board.rakpaktai.com", name="รักปักษ์ใต้ (ทดลอง)", trial=True, confirm_code=True,
    required=("description",),
    login_url="https://board.rakpaktai.com/index.php?action=login",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href*='action=logout']",
    new_listing_url="https://board.rakpaktai.com/index.php?action=post;board=3",
    fields=(F("#postmodify [name=subject]", "title", max_length=80),
            F("#message", "description")),
    submit_selector="#postmodify input[type=submit]:not([name=preview])",
    success_selector="",  # unknown until a real submission
    my_listings_url="https://board.rakpaktai.com/board/3",
    listing_link_selector="td.subject a[href*='/topic/']", id_pattern=r"/topic/(\d+)",
    public_url="https://board.rakpaktai.com/topic/{id}",
    pause_ms=8000,
)
