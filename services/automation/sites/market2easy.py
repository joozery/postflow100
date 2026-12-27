"""market2easy.com -- TRIAL: filled, but no real submission is confirmed.

No membership. A person answers the typed CAPTCHA, and the listing only appears after the link
in the website's e-mail is opened, so the first result is always "could not be confirmed".
The e-mail goes to the connected account's username.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"house": "3", "townhouse": "153", "condominium": "6", "commercial": "4",
         "apartment": "154", "office": "156", "warehouse": "157", "land": "5"}
START = "https://www.market2easy.com/?view=selectcity&targetview=post&cityid=-1&lang=th"
CITY = "a[href*='view=post&postevent=']"

RECIPE = SiteRecipe(
    key="market2easy.com", name="Market2Easy (ทดลอง)", trial=True,
    open_access=True, confirm_code=True,
    required=("description", "contactPhone"),
    login_url=START, new_listing_url=START,
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector=CITY,
    fields=(
        F(CITY + ":text-is('{value}')", "province", "click"),
        F("a[href*='view=post'][href$='&catid=3']", "", "click", fixed="property"),
        F("a[href$='subcatid={value}']", "propertyType", "click", TYPES),
        F("#adtitle", "title", max_length=80), F("[name=area]", "district", max_length=50),
        F("#addesc", "description", "tinymce"), F("[name=price]", "price", max_length=12),
        F("[name='x[1]']", "listingType", "select", {"sale": "ขาย", "rent": "ให้เช่า"}),
        F("[name='x[9]']", "contactPhone", optional=True),
        F("[name=expire_ads]", "", "select", fixed="90"),
        F("#email", "accountUsername", max_length=50),
        F("[name=showemail][value='0']", "", "check", fixed="hide"),
    ),
    image_inputs=tuple(f"[name='pic[]'] >> nth={n}" for n in range(6)), max_images=6,
    answer_image_selector="img[src*='captcha.png']", answer_input_selector="#captcha",
    submit_selector="#post_button",
    success_selector="",  # unknown until a real submission
    my_listings_url="https://www.market2easy.com/?view=ads&cityid=-1&lang=th&catid=3",
    listing_link_selector="a[href]", id_pattern=r"adid=(\d+)",
)
