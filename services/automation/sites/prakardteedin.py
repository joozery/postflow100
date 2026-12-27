"""prakardteedin.com -- TRIAL: filled, but no real submission is confirmed. Land only."""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

RECIPE = SiteRecipe(
    key="prakardteedin.com", name="ประกาศที่ดิน (ทดลอง)", trial=True, match_title=True,
    required=("description", "province"),
    login_url="https://prakardteedin.com/",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href$='/account/logout/']",
    new_listing_url="https://prakardteedin.com/submit-listing/details/",
    fields=(
        # Its only category list is "land in <province>"; two provinces are spelled differently.
        F("[name=categories]", "propertyType", "select", {"land": "20"}),
        F("[name=categories]", "location", "pick",
          {"ที่ดินกรุงเทพมหานคร": "20", "ที่ดินนครนายก": "49"}, template="ที่ดิน{province}"),
        F("[name=title]", "title", max_length=256),
        F("[name=description]", "description", max_length=10240),
    ),
    image_input_selector=".hp-form--listing-submit input[type=file]",
    # The draft keeps the photos of an attempt that stopped halfway.
    image_remove_selector=".hp-form--listing-submit [data-component=file-delete]",
    image_uploaded_selector=".hp-form--listing-submit .hp-field--attachment-upload img",
    submit_selector=".hp-form--listing-submit button[type=submit]",
    success_selector="",  # unknown until a real submission
    my_listings_url="https://prakardteedin.com/account/listings/",
    listing_link_selector="a[href*='prakardteedin.com/listing/']",
)
