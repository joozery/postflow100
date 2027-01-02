"""sawasdmarket.com -- a real listing with 6 photos was checked on 2026-12-27.

Each photo has its own pop-up. Number 0 is the cover, 1 to 6 are the photos in the listing.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {
    "land": "25", "apartment": "34", "condominium": "29", "townhouse": "26", "house": "30",
    "commercial": "36", "office": "37", "warehouse": "307",
}

RECIPE = SiteRecipe(
    key="sawasdmarket.com", name="สวัสดีมาร์เก็ต", match_title=True,
    required=("description",),
    login_url="https://sawasdmarket.com/",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href$='/logout']",
    new_listing_url="https://sawasdmarket.com/member/post_detail",
    fields=(
        F("[name=type]", "listingType", "select", {"sale": "S", "rent": "FR"}),
        F("#category", "", "pick", fixed="24"),  # อสังหาริมทรัพย์
        F("#sub_category", "propertyType", "pick", TYPES),
        F("#province", "province", "pick"),
        F("#subject", "title", max_length=250),
        F("#detail", "description", "tinymce"),
        F("#price", "price"),
        F("[name=expire_day]", "", "select", fixed="360"),
    ),
    image_popup_link="a[href$='/upload_post_image/{n}']", image_popup_first=0,
    image_input_selector="#file", image_popup_submit="#button",
    image_uploaded_selector="#form img[src*='/files/posts/']",
    max_images=6,
    submit_selector="#submit",
    success_selector="",
    my_listings_url="https://sawasdmarket.com/member/post",
    listing_link_selector="a[href*='sawasdmarket.com/'][href*='/view/']",
    id_pattern=r"/view/(\d+)",
    delete_in_list="a.action-delete", delete_dialog="ยืนยันการลบข้อมูล",
)
