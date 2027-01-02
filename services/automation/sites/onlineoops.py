"""market.onlineoops.com -- a real listing was published and checked on 2026-12-27."""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"house": "home", "condominium": "condominium", "townhouse": "townhouse",
         "land": "land", "commercial": "commercial-building", "apartment": "apartment",
         "office": "office-space", "warehouse": "others"}

# Which boxes there are depends on the kind of property; a condominium must have its bedrooms, and a
# house its number of floors.
ROOMS = "#post-form select[name^=Attr]:has(option:text('{}'))"
MOST = {"5": ">5", **{str(n): ">5" for n in range(6, 201)}}

RECIPE = SiteRecipe(
    key="market.onlineoops.com", name="OnlineOops", match_title=True,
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
        F("#post-form [name^=Attr]", "propertyType", "wait",
          {**TYPES, "apartment": "", "warehouse": ""}),  # these two have no such boxes
        F(ROOMS.format("ชั้น"), "floorNumber", "select", MOST, optional=True),
        F(ROOMS.format("ห้องนอน"), "bedrooms", "select", MOST, optional=True),
        F(ROOMS.format("ห้องน้ำ"), "bathrooms", "select", MOST, optional=True),
        F(ROOMS.format("ที่จอดรถ"), "parkingSpaces", "select", MOST, optional=True),
    ),
    image_input_selector="#postmarketthth-images", max_images=6,
    submit_selector="#post-form button:has-text('ยืนยันลงประกาศ')",
    success_selector="", refused_selector=".has-error .help-block",
    my_listings_url="https://market.onlineoops.com/post/my-classified",
    listing_link_selector="a[href^='/1'], a[href^='/2'], a[href^='/3']",
    id_pattern=r"/(\d+)$",
    # It closes a listing rather than erasing it.
    delete_in_list="a.btn-danger[href*='/post/close']", delete_dialog="ปิดประกาศนี้",
)
