"""rakpramool.com -- proven by a real listing (24336, 2026-12-28), public at once.

Every listing ticks "legal_consent_clause11_12" (the goods are legal and the seller answers for
their licences), which the website keeps as a digital signature. The owner agreed on 2026-12-28.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

RECIPE = SiteRecipe(
    key="rakpramool.com", name="รักประมูล", match_title=True,
    required=("description",),
    login_url="https://rakpramool.com/index.php?page=login",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="a[href*='page=my_market_products']",
    new_listing_url="https://rakpramool.com/index.php?page=post_market",
    fields=(
        F(".pm-type-pill[data-mtype='{value}']", "listingType", "click",
          {"sale": "1", "rent": "3"}),
        F("#pm_name", "title"),
        F("#pm_category_id", "", "pick", fixed="21"),  # อสังหาริมทรัพย์: contacts allowed
        F("#main_price", "price"),
        F("textarea[name=description]", "description"),
        F("label[for=pmConsentClause1112]", "", "click", fixed="agree"),
    ),
    image_inputs=tuple(f"#file_{n}" for n in range(1, 10)), max_images=9,
    submit_selector="#btn-save-market",
    # It reads "water heater" in a description as selling one, which needs a safety licence.
    blocked_selector="span.text-muted:has-text('พบ:')",
    success_selector="",  # found in "my listings" instead
    my_listings_url="https://rakpramool.com/index.php?page=my_market_products",
    listing_link_selector="a[href*='view_market_product']",
    id_pattern=r"[?&]id=(\d+)",
    delete_in_list="button.delete_market", delete_confirm_selector="#confirm_modal #confirm",
)
