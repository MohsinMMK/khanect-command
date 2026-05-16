# Rate-limit and Auth Abuse Controls

Status: app-level controls implemented. No public DNS, proxy, firewall, TLS, or Compose binding changes were made.

## App controls

Django REST Framework throttles are enabled globally:

- `DRF_ANON_THROTTLE_RATE` default: `120/min`
- `DRF_USER_THROTTLE_RATE` default: `600/min`
- `PUBLIC_AUTH_THROTTLE_RATE` default: `10/min`

`/api/auth/login/` uses separate `auth` scoped throttle so login abuse can be tightened without making normal local browsing unusable.

When limit exceeded, API returns HTTP `429 Too Many Requests`.

## Local development

Defaults keep local dev usable. Developers may lower rates in tests with `override_settings` or raise rates locally in `.env` if needed.

## Public exposure requirements

App throttles are not enough for public beta exposure. Before exposure:

- Add proxy-level rate limits for `/api/auth/login/`, API bursts, and large uploads.
- Keep admin and status exposure policy documented in production checklist.
- Confirm `PUBLIC_RATE_LIMIT_POLICY` describes both proxy and app controls.
- Treat public exposure as no-go if app throttles or proxy controls are disabled.

## Monitoring

Monitor:

- HTTP `429` count by path and source IP.
- Failed login count and repeated username/IP pairs.
- Request latency and 5xx rates after throttle changes.
- Cache health, because DRF throttles depend on Django cache backend.

## Operations notes

Use stricter production values if abuse appears. Prefer changing env and redeploying over code changes. Keep rates high enough for normal meeting workflows but low enough to slow credential stuffing and anonymous API scraping.
