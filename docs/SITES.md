# Target websites

`services/automation/sites/catalog.json` holds the 100 sites (plus DDproperty, Hipflat and
Facebook) with the result of a homepage check on 2026-12-26. "Online" means the homepage
answered, not that posting works or is permitted.

First adapter candidates (online, and the previous iMacros program had a form for them):
taladx.com, prakardproperty.com, teedin108.com, hometophit.com, thaimyland.com, teedin2.com,
talad.me, market.onlineoops.com. Each needs a real account to build and test.

## taladx.com (draft, not registered)
Recipe: `services/automation/sites/taladx.py`. Check the form without submitting:
`cd services && PYTHONPATH=api:. uv run python ../scripts/dry_run_site.py taladx shot.png`

To finish, with a real account: sign-in check, success page, "my listings", edit password field,
delete and renew. Site rules: one item per listing, no duplicate listings, no links to other sites.
