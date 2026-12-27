"""market.onlineoops.com -- TRIAL: filled, but no real submission is confirmed."""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"house": "home", "condominium": "condominium", "townhouse": "townhouse",
         "land": "land", "commercial": "commercial-building", "apartment": "apartment",
         "office": "office-space", "warehouse": "others"}

RECIPE = SiteRecipe(
    key="market.onlineoops.com", name="OnlineOops (ทดลอง)", trial=True, match_title=True,
    required=("description", "contactPhone"),
    login_url="https://market.onlineoops.com/user/login",
    username_selector="", password_selector="", login_submit_selector="",
    # "My listings" links are shown to visitors too, over a list of everyone's listings.
    logged_in_selector="a[href='/user/logout']",
    new_listing_url="https://market.onlineoops.com/post/free",
    fields=(
        F("#postmarketthth-name", "title"),
        F("#postmarketthth-quality-type--1", "", "check", fixed="second"),
        F("#postmarketthth-price", "price"),
        F("#cate_class", "", "pick", fixed="property"),
        F("#subcat-id", "propertyType", "pick", TYPES),
        F("#postmarketthth-detail", "description"),
        F("#province", "province", "pick"), F("#district_id", "district", "pick"),
        F("#postcontact-mobile", "contactPhone"),
    ),
    image_input_selector="#postmarketthth-images", max_images=6,
    submit_selector="#post-form button:has-text('ยืนยันลงประกาศ')",
    success_selector="",  # unknown until a real submission
    my_listings_url="https://market.onlineoops.com/post/my-classified",
    listing_link_selector="a[href^='/1'], a[href^='/2'], a[href^='/3']",
    id_pattern=r"/(\d+)$",
)
