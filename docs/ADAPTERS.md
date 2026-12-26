# Website adapter interface

Defined in `services/automation/adapters/base.py`; registered in `registry.py`.

| Member | Meaning |
|-|-|
| `key`, `name`, `method`, `is_demo` | identity; method is `official_api`, `browser` or `manual` |
| `capabilities` | set of `Capability`; the engine refuses anything not listed |
| `rate_limit_per_minute` | per website |
| `credential_fields`, `custom_fields` | drive the connect form and wizard step 4 |
| `validate_account(ctx)` | check the stored credentials |
| `validate_property(data)` | list of problems, empty when publishable |
| `map_property(data, custom)` | category and location mapping |
| `authenticate(ctx)` | may raise `VerificationRequired` |
| `upload_images(ctx, images)` | returns remote references |
| `create_listing(ctx, payload, images, key)` | may raise `UncertainSubmission` |
| `find_listing(ctx, key)` | verification: listing or `None` |
| `update_listing / renew_listing / delete_listing` | optional |

Errors: `TransientError` (retried), `PermanentError` (failed), `VerificationRequired`
(paused), `UncertainSubmission` (verified before anything else happens).

## Websites without an API (most of them)
`browser_site.BrowserSiteAdapter` drives Chromium from a `SiteRecipe`: URLs, selectors and
value mapping. Register `BrowserSiteAdapter(recipe)` in `registry.py` after testing it
against the real site with your own account. It creates and verifies listings, and can also
renew and delete once the recipe sets `listing_url` and their selectors; there is no update yet. Multi-page forms or unusual widgets need a subclass.

The property code is written into the description and used to find the listing again, so
`listing_link_selector` must match elements whose text shows it (override `find_listing` if
the site's "my listings" page shows only titles).

A typed CAPTCHA or arithmetic question (`answer_image_selector`, `answer_input_selector`) is
shown on the job and typed by the account owner while the browser waits 150 seconds. No program
reads it. `before_form` clicks through category pages before the form.

Widgets such as reCAPTCHA, and OTP, pause the job. Sign in by hand with `scripts/connect_session.py <account id>`
(opens a visible browser on the same computer; a headless server would need a remote-view
tool, which is not built), then press resume.

## Adding a real adapter
1. Confirm the website's terms permit the method and the account owner authorised it.
2. Prefer an official API. For browser work use `automation/browser/manager.py`.
3. Declare only capabilities that have been implemented **and tested**.
4. Never work around CAPTCHA, OTP, MFA, rate limits or anti-bot measures.
5. Register it and add tests like `tests/test_engine.py`.
