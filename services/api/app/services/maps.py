"""Coordinates from what people copy out of Google Maps: a link, a short link or "13.7, 100.5"."""

import re
from urllib.parse import parse_qs, unquote, urljoin, urlsplit

import httpx

from app.errors import ApiError

NUMBER = r"(-?\d{1,3}(?:\.\d+)?)"
PAIR = re.compile(rf"^\s*(?:loc:)?\s*{NUMBER}\s*,\s*{NUMBER}\s*$")
# The pin itself comes before "@", which is only the middle of the screen.
PIN = re.compile(rf"!3d{NUMBER}!4d{NUMBER}")
SCREEN = re.compile(rf"@{NUMBER},{NUMBER}")
IN_PATH = re.compile(rf"/(?:search|place|dir/[^/]*)/{NUMBER},\s*{NUMBER}(?=[/?]|$)")
# The server fetches these addresses, so nothing outside Google Maps is ever opened.
HOSTS = re.compile(r"^(maps\.app\.goo\.gl|goo\.gl|((www|maps|consent)\.)?google\.(com|co\.th))$")


def _valid(match: re.Match[str] | None) -> tuple[float, float] | None:
    if not match:
        return None
    latitude, longitude = float(match[1]), float(match[2])
    return (latitude, longitude) if abs(latitude) <= 90 and abs(longitude) <= 180 else None


def from_link(link: str) -> tuple[float, float] | None:
    query = parse_qs(urlsplit(link).query)
    text = unquote(link).replace("+", " ")
    if found := _valid(PIN.search(text)):
        return found
    for name in ("q", "query", "ll", "destination", "daddr"):
        for value in query.get(name, []):
            if found := _valid(PAIR.match(value)):
                return found
    return _valid(IN_PATH.search(text)) or _valid(SCREEN.search(text))


def _allowed(link: str) -> bool:
    try:
        parts = urlsplit(link)
        return (parts.scheme == "https" and parts.port in (None, 443) and not parts.username
                and bool(HOSTS.match(parts.hostname or "")))
    except ValueError:
        return False


async def locate(text: str, transport: httpx.AsyncBaseTransport | None = None,
                 ) -> tuple[float, float]:
    if found := _valid(PAIR.match(text)):
        return found
    # The share button of the app copies the name of the place in front of the link.
    match = re.search(r"https?://\S+", text)
    link = re.sub("^http://", "https://", match[0]) if match else ""
    if not _allowed(link):
        raise ApiError(422, "INVALID_MAP_LINK", "Paste a Google Maps link or coordinates")
    try:
        async with httpx.AsyncClient(timeout=8, transport=transport,
                                     headers={"Accept-Language": "th"}) as client:
            for _ in range(6):
                if found := from_link(link):
                    return found
                if urlsplit(link).hostname == "consent.google.com":
                    link = parse_qs(urlsplit(link).query).get("continue", [""])[0]
                    if not _allowed(link):
                        break
                    continue
                async with client.stream("GET", link) as response:  # only the redirect matters
                    if not response.is_redirect:
                        break
                    link = urljoin(link, response.headers.get("location", ""))
                if not _allowed(link):
                    break
    except (httpx.HTTPError, httpx.InvalidURL, ValueError) as exc:
        raise ApiError(502, "MAP_UNAVAILABLE", "Google Maps did not answer. Try again") from exc
    # The page of a link that only names a place shows a position too, but not that place's.
    raise ApiError(422, "NO_COORDINATES", "This link has no exact position")
