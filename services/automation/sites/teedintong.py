"""teedintong.com -- proven by a real listing (3422, 2026-12-28), public at once.

One photo only. A new listing goes into a queue that the website's admin works through,
who may rewrite its text later. Each listing costs 20 of the account's credits.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

RECIPE = SiteRecipe(
    key="teedintong.com", name="ที่ดินทอง (หัก 20 เครดิต)", match_title=True, uses_credits=True,
    required=("description", "address"),
    login_url="https://www.teedintong.com/login.php",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href*='logout']",
    new_listing_url="https://www.teedintong.com/add_listing.php",
    fields=(
        F("#title", "title"), F("#description", "description"), F("#price", "price"),
        F("#location", "location"),
    ),
    image_inputs=("#photo",),
    submit_selector="form button[type=submit]",
    success_selector="",  # found in "my listings" instead
    my_listings_url="https://www.teedintong.com/my_listings.php",
    listing_link_selector="a[href^='/listing/']",
    delete_in_list="a.tdt-card-btn.delete", delete_dialog="ต้องการลบประกาศนี้",
)
