"""banteedin108.com -- TRIAL: filled, but no real submission is confirmed.

Photos are uploaded after "save" is pressed, and only then does the website send the form.
Listings go under "Broker", like the account's existing ones. The site is plain http.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {
    "house": "1", "condominium": "3", "townhouse": "4", "commercial": "5", "office": "5",
    "apartment": "6", "land": "8", "warehouse": "13",
}

RECIPE = SiteRecipe(
    key="banteedin108.com", name="บ้านที่ดิน108 (ทดลอง)", trial=True, match_title=True,
    required=("description", "contactPhone"),
    login_url="http://banteedin108.com/sign/login",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href$='/member/logout']",
    new_listing_url="http://banteedin108.com/member/projectform",
    fields=(
        F("[name=g_type]", "", "select", fixed="7"),
        F("[name=g_id]", "propertyType", "select", TYPES),
        F("[name=project_name]", "title"),
        F("[name=price]", "price"), F("[name=price_txt]", "price"),
        F("[name=address]", "location"),
        F("[name=province_id]", "province", "pick"), F("[name=khet_id]", "district", "pick"),
        F("[name=project_owner]", "contactName"), F("[name=tel_no]", "contactPhone"),
        F("[name=email]", "contactEmail"), F("[name=code_product]", "code"),
        F("[name=detail_product]", "description", "html"),
    ),
    image_input_selector="#gallery input[type=file]", max_images=11,
    submit_selector="#btn-save",
    success_selector="",  # unknown until a real submission
    my_listings_url="http://banteedin108.com/member/project",
    listing_link_selector="#example a[href*='/product/view/']",
    id_pattern=r"/product/view/(\d+)",
)
