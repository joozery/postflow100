"""teedintong.com -- TRIAL: filled, but no real submission is confirmed.

One photo only. A new listing goes into a queue that the website's admin works through,
so it may not be public, or visible in "my listings" under our title, straight away.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

RECIPE = SiteRecipe(
    key="teedintong.com", name="ที่ดินทอง (ทดลอง หัก 20 เครดิต)", trial=True, match_title=True,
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
    success_selector="",  # unknown until a real submission
    my_listings_url="https://www.teedintong.com/my_listings.php",
    listing_link_selector="a[href^='/listing/']",
)
