# Proposal: configurable schema URL routing

## Open questions

### Q1. Should routing mode be selected at build time or at runtime?

**Why it matters:** The viewer is a static site deployed to S3 and CloudFront. The configuration mechanism determines whether changing mode requires a new build and how much deployment complexity is added.

**Worked example:** If production needs query routing temporarily to diagnose source-specific traffic, a build-time setting requires rebuilding and redeploying the bundle. A runtime setting could switch modes without rebuilding, but needs a runtime configuration source that every page load can read and cache consistently.

**Options:**

- **A — Build-time environment setting:** Build with `SCHEMA_URL_ROUTING_MODE=fragment` or `query`, compile the selected value into the app, and use `fragment` when unset. Changing mode requires another build and deploy.
- **B — Runtime configuration file:** Load a small deployment config file from S3, allowing operators to switch mode without rebuilding. This adds a request and requires cache and failure behavior for the config file.

**Recommendation: A — Build-time environment setting.** This gives deployments a clear, reviewable choice with minimal runtime complexity. The tradeoff is that changing modes requires a build and deployment, which is acceptable for an operational routing choice.

## Goal

Make the schema URL carrier configurable while supporting both query and fragment routing. Use fragment routing by default to avoid varying CloudFront cache keys by schema URL and to keep full source URLs out of viewer request logs.

The two generated route forms are:

- **Fragment mode:** `/view/%23#schema-url=https%3A%2F%2Fexample.test%2Fschema.json`
- **Query mode:** `/view/%23?url=https%3A%2F%2Fexample.test%2Fschema.json`

This change does not aim to reduce browser request count. The potential caching benefit is fewer cache-key variants and possibly fewer origin fetches for the app shell; measure that separately from total viewer requests.

## Current behavior

`src/route-path.ts` currently selects the fragment form only when `shouldUseFragmentForSchemaUrl` detects a schema URL with a query string, embedded username/password, or a loopback hostname. Other schema sources use `?url=`. `src/LoadSchema.tsx` accepts both forms, preferring the query parameter if both are present. The app's tree location is in the pathname, and internal navigation preserves both `location.search` and `location.hash` in `src/search-preserving-link.tsx`.

CloudFront's default cache behavior in `templates/cloudfront-site.yaml` forwards query strings. When query strings are forwarded, query values can be part of the cache key, so different `url=` values may cause otherwise identical app-shell requests to use separate cache entries. Confirm the deployed distribution's effective cache policy before drawing conclusions about origin requests or cost. CloudFront access logs include the request URI query, so schema URLs carried in `?url=` may appear in those logs. Browsers do not send URL fragments in HTTP requests, so fragment-carried schema URLs are absent from the viewer request, cache key, and CloudFront access log.

## Proposed behavior

- Add a build-time setting named `SCHEMA_URL_ROUTING_MODE` with supported values `fragment` and `query`.
- Default to `fragment` when the setting is unset.
- In fragment mode, generate all new schema routes with `#schema-url=...`.
- In query mode, generate all new schema routes with `?url=...`.
- Keep loading both forms in either mode so existing bookmarks and shared links remain valid. Prefer the query parameter when both are present to preserve current behavior for ambiguous legacy links.
- Keep tree references in the pathname, as they are now. Encode and decode the schema URL as a single value in the selected carrier.
- Do not let the mode change URL validation, localhost permission behavior, credential rejection, redirects, or schema fetching behavior.

Query mode deliberately restores server-visible source URLs and may create distinct cache keys. It is an operator-selected compatibility and diagnostic mode, not the default. Fragment mode does not conceal the URL from the person using the browser: it remains visible in the address bar, browser history, copied links, and client-side code.

## Evaluation plan

### 1. Verify infrastructure behavior

- Inspect the deployed CloudFront distribution's effective cache policy and confirm whether query values are part of the cache key and forwarded to S3.
- Establish whether `/view/...` requests currently have materially different cache-hit ratios or origin-fetch rates by `url=` value. Separate viewer request counts from origin requests and bytes; cache-key changes may affect the latter without changing total viewer request count.
- Confirm the access-log fields, retention, and access controls for the active log bucket. Determine whether query strings are stored and who can read them.

### 2. Verify both configured modes

- Build once with `SCHEMA_URL_ROUTING_MODE=fragment`, once with `SCHEMA_URL_ROUTING_MODE=query`, and once with the setting omitted. Confirm the omitted setting behaves exactly like fragment mode.
- Confirm that each mode generates its selected carrier for ordinary HTTPS schema URLs and that the parser still loads links from either carrier.
- Exercise schema sources with query parameters, loopback hosts, and external references. Verify percent encoding for `+`, `#`, `&`, Unicode, and long URLs.
- Check direct loads, refresh, browser back/forward, copied bookmarks, links opened in a new tab, and navigation between properties and definitions.
- Confirm localhost permission remains transient and is not granted just because a copied URL is opened. Confirm credential-bearing URLs remain rejected.
- Ensure the schema tree pointer remains represented by the pathname and is not confused with `#schema-url`.

### 3. Compare measurable outcomes

Use matched time windows before and after enabling fragment mode, and record:

- viewer request count and bytes downloaded, expected to remain broadly unchanged;
- CloudFront cache-hit ratio, origin request count, and origin bytes for app-shell and `/view/...` requests;
- cache misses or entries associated with distinct schema URLs, if available from logs or a controlled test;
- the number of logged query strings containing schema URLs before and after;
- successful schema loads, navigation failures, and reports of broken old links.

Do not interpret a fall in logged schema URLs as a fall in incoming traffic. Fragment contents are not visible to CloudFront by design. If source-specific traffic diagnosis is still needed in fragment mode, decide whether client-side telemetry using hostname-only or category-level values can meet the need without logging full URLs or secrets.

## Success criteria

- Both configured modes generate working routes, and both modes continue to load legacy links from either carrier.
- An unset setting selects fragment mode.
- Direct loading, navigation, browser history, and localhost safeguards work in either mode.
- Fragment mode removes schema source values from viewer query logs and avoids query-driven cache-key variation for those values.
- Measurements show whether fragment mode improves cache reuse or origin request volume. Do not claim a viewer request-count reduction from this routing change.
- Operators can select query mode through the documented build setting when server-visible source URLs are needed for a specific deployment.

## Risks and tradeoffs

- **Reduced observability in the default mode:** CloudFront, S3 origins, and edge functions cannot inspect fragments. Rules, metrics, or diagnostics that depend on the source URL in the request query will not see it.
- **Compatibility and sharing:** Old bookmarks and third-party links must continue to load. Any external tooling that reads `?url=` may need migration time.
- **Browser history and router behavior:** The hash carries schema-source state. Future features that use URL fragments for anchors or routing must account for the `schema-url` format.
- **Privacy is not complete secrecy:** Fragment routing only keeps the source URL out of this viewer's HTTP request and its infrastructure logs; it remains in the browser and may be shared by the user.
- **No direct request-count reduction:** Fragment routing does not remove document, script, stylesheet, or favicon requests. The favicon reduction proposal addresses that separate pattern.
- **Cache behavior requires validation:** CloudFront configuration and deployed policy may differ from the repository template. Measure origin requests and cache hits rather than inferring cost from viewer request counts alone.
- **Configuration drift:** The deployed bundle's selected mode should be identifiable from build/deployment metadata so operators know whether query mode is active.

## Suggested rollout

1. Record baseline cache and logging measurements and verify the live cache policy.
2. Implement the build-time setting with fragment as the default and retain parsing for both URL formats.
3. Verify both build configurations and the unset default, then test routing compatibility.
4. Deploy fragment mode and compare cache behavior over matched periods.
5. Document how to build in query mode, why it may be useful, and that it exposes schema URLs to request logging and query-based cache variation.

## Scope

This proposal covers route generation mode, compatibility parsing, and evaluation. It does not change CloudFront configuration, log retention, client-side analytics, or the schema-fetching security policy.
