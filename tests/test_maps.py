import httpx
import pytest

from app.errors import ApiError
from app.services.maps import locate
from app.services.properties import missing_for_publish


def google(pages: dict[str, httpx.Response], opened: list[str]) -> httpx.MockTransport:
    def answer(request: httpx.Request) -> httpx.Response:
        opened.append(str(request.url))
        return pages[str(request.url)]
    return httpx.MockTransport(answer)


@pytest.mark.parametrize(("text", "expected"), [
    ("13.7208, 100.4045", (13.7208, 100.4045)),
    ("https://www.google.com/maps?q=13.72,100.40", (13.72, 100.40)),
    ("https://www.google.com/maps/@13.72,100.40,17z", (13.72, 100.40)),
    ("https://maps.google.com/maps/search/13.72,+100.40?entry=tts", (13.72, 100.40)),
    # The pin, not the middle of the screen.
    ("https://www.google.com/maps/place/X/@13.1,100.1,17z/data=!3m1!8m2!3d13.72!4d100.4",
     (13.72, 100.4)),
])
async def test_coordinates_inside_the_text(text, expected):
    assert await locate(text, google({}, [])) == expected


async def test_a_short_link_is_followed():
    short = "https://maps.app.goo.gl/abc"
    place = "https://www.google.com/maps/place/Home/@13.72,100.4,17z"
    opened: list[str] = []
    transport = google({
        short: httpx.Response(302, headers={
            "location": f"https://consent.google.com/m?continue={place}"}),
    }, opened)
    assert await locate(f"Home {short}", transport) == (13.72, 100.4)
    assert opened == [short]


async def test_a_link_with_only_a_name_is_not_guessed():
    place = "https://www.google.com/maps/place/Wat+Arun"
    with pytest.raises(ApiError) as error:
        await locate(place, google({place: httpx.Response(200, text="center=14.0,100.6")}, []))
    assert error.value.code == "NO_COORDINATES"


@pytest.mark.parametrize("text", [
    "http://127.0.0.1/maps", "https://google.com.evil.example/maps?q=1,1", "บ้านสวย",
    "https://user@www.google.com/maps", "https://www.google.com:8443/maps", "https://[bad",
])
async def test_other_addresses_are_never_opened(text):
    opened: list[str] = []
    with pytest.raises(ApiError) as error:
        await locate(text, google({}, opened))
    assert error.value.code == "INVALID_MAP_LINK" and not opened


async def test_a_redirect_away_from_google_is_not_followed():
    short, opened = "https://maps.app.goo.gl/abc", []
    transport = google({short: httpx.Response(302, headers={"location": "http://10.0.0.1/"})},
                       opened)
    with pytest.raises(ApiError) as error:
        await locate(short, transport)
    assert error.value.code == "NO_COORDINATES" and opened == [short]


@pytest.mark.parametrize(("deal", "missing"), [
    ("sale", ["salePrice"]), ("rent", ["rentalPrice"]), ("lease_transfer", ["salePrice"]),
    ("sale_rent", ["salePrice", "rentalPrice"]),
])
def test_each_kind_of_listing_needs_its_own_price(deal, missing):
    data = dict.fromkeys(("title", "description", "propertyType", "province", "district"), "x")
    assert missing_for_publish({**data, "listingType": deal}) == missing
