"""hyresidence.com -- TRIAL: the listing form is proven, the photo upload after it is not.

Submitting the form creates the listing at once; the next page takes the photos. That page also
has a box for the title deed, which is left empty.
"""

from automation.adapters.browser_site import FormField as F
from automation.adapters.browser_site import SiteRecipe

TYPES = {"house": "1", "townhouse": "2", "condominium": "3", "apartment": "4", "office": "6",
         "commercial": "7", "land": "9"}

RECIPE = SiteRecipe(
    key="hyresidence.com", name="HY Residence (ทดลอง)", trial=True, match_title=True,
    required=("description", "district"),
    login_url="https://hyresidence.com/login",
    username_selector="", password_selector="", login_submit_selector="",
    logged_in_selector="#logout-form",
    new_listing_url="https://hyresidence.com/post/new",
    fields=(
        # The type decides which of the boxes below are shown. For a condo the project stays on
        # the website's own "project not found".
        F("#property-type", "propertyType", "pick", TYPES),
        F("#property-buy-type", "listingType", "pick", {"rent": "1", "sale": "2"}),
        F("#post-new [name=title]", "title"),
        F("#post-new .ck-editor__editable", "description", "ckeditor5"),
        F("#province", "province", "pick"), F("#amphure", "district", "pick"),
        F("#district", "subdistrict", "pick"),
        F("#area_rai, [name=area_rai]", "", fixed="0", optional=True),
        F("#area_ngan, [name=area_ngan]", "", fixed="0", optional=True),
        F("#land_area, [name=land_area]", "landArea", optional=True),  # all of it, in sq. wah
        F("#post-new [name=area]", "usableArea", optional=True),
        F("#post-new [name=bedroom]", "bedrooms", optional=True),
        F("#post-new [name=bathroom]", "bathrooms", optional=True),
        F("#post-new [name=floor]", "floorNumber", optional=True),
        F("#post-new [name=price]", "price"),
    ),
    submit_selector="#post-new [type=submit]:has-text('ถัดไป')",
    success_selector="#dropzone",
    created_pattern=r"/property-type/(?P<type>\d+)/.*/id/(?P<id>\d+)",
    public_url="https://hyresidence.com/property/property-type/{type}/id/{id}",
    # The first hidden box belongs to the property photos, the second to the title deed.
    photos_input_selector="input.dz-hidden-input >> nth=0",
    photos_sent_to="/image/upload/property/store", max_images=20,
    my_listings_url="https://hyresidence.com/profile",
    listings_page_url="https://hyresidence.com/profile?page={page}",
    listing_link_selector="a[href*='/property/property-type/'][href*='/id/']",
    id_pattern=r"/property-type/(?P<type>\d+)/id/(?P<id>\d+)",
)
