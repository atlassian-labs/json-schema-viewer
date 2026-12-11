# Proposal: evaluate fragment-based schema routing

## Question

Should the viewer encode the schema source as a URL fragment, such as `#schema-url=https%3A%2F%2Fexample.test%2Fschema.json`, for every schema route instead of using the query parameter form, `?url=https%3A%2F%2Fexample.test%2Fschema.json`?

This proposal is to evaluate the change before deciding whether to make fragment routing canonical.

## Current behavior

`src/route-path.ts` chooses the fragment form only when `shouldUseFragmentForSchemaUrl` detects a schema URL with a query string, embedded username/password, or a loopback hostname. Other schema sources use `?url=`. `src/LoadSchema.tsx` accepts both forms, preferring the query parameter when both are present. The app's tree location is in the pathname, so the hash is currently available as a carrier for the schema source. Internal navigation preserves both `location.search` and `location.hash` in `src/search-preserving-link.tsx`.

CloudFront's default cache behavior in `templates/cloudfront-site.yaml` forwards query strings. A query string is part of a CloudFront cache key when query strings are forwarded, so different `url=` values may cause otherwise identical app-shell requests to use separate cache entries. This should be confirmed against the deployed distribution's effective cache policy before drawing conclusions about origin requests or cost. CloudFront access logs include the request URI query; the app's schema URL can therefore appear in logs when it is carried in `?url=`. A URL fragment is client-side state: browsers do not send it in the HTTP request, so it is absent from CloudFront's request URI, cache key, and access log.

## Hypothesis

Making the schema source a fragment for all viewer links could:

- avoid placing schema source URLs in CloudFront query logs;
- avoid `url=` creating distinct cache keys for viewer shell requests, potentially improving cache reuse and reducing origin fetches;
- leave the number of browser-to-CloudFront page requests unchanged by itself. A fragment change does not remove document, JavaScript, stylesheet, or favicon requests.

These benefits are hypotheses until verified against the active CloudFront configuration and representative access logs. Fragment routing also makes the schema source invisible to server-side routing and edge rules, which may be useful for privacy but would remove a source of operational visibility.

## Options

1. **Keep the current mixed behavior.** Lowest compatibility risk. Continue using query strings for ordinary URLs and fragments for URLs that need special encoding or should not enter the query string.
2. **Make fragments canonical, retain query compatibility.** Generate all new viewer links with `#schema-url=...`; continue reading legacy `?url=` links. This is the main option to prototype and measure.
3. **Keep query routing and adjust caching/logging.** If cache fragmentation is the only measured cost, configure the cache policy to exclude the schema-source query parameter from the cache key or redact/restrict query logging, while preserving server visibility where needed. Validate CloudFront behavior carefully before changing a production policy.

## Evaluation plan

### 1. Verify infrastructure behavior

- Inspect the deployed CloudFront distribution's effective cache policy and confirm whether query values are part of the cache key and forwarded to S3.
- Establish whether requests for `/view/...` currently have materially different cache-hit ratios or origin-fetch rates by `url=` value. Separate viewer request counts from origin requests and bytes; a cache-key change may affect the latter without changing total viewer request count.
- Confirm the access-log fields, retention, and access controls for the active log bucket. Determine whether query strings are currently stored and who can read them.

### 2. Prototype route encoding without removing compatibility

- Change generated routes in a prototype to put every schema source in `#schema-url=...`.
- Keep parsing both `?url=` and `#schema-url=` during evaluation. Define precedence explicitly; retain current query-first behavior for ambiguous legacy URLs unless tests show a better migration rule.
- Preserve the current safeguards for credential-bearing, query-bearing, and localhost URLs. Confirm that localhost permission state still works when the route is copied or reloaded; today the permission is transient navigation state, so a copied link must not silently gain that permission.
- Exercise links for ordinary HTTPS URLs, URLs with query parameters, loopback sources, external references, and schema routes that navigate among properties and definitions. Check direct loads, refresh, browser back/forward, copied bookmarks, and links opened in a new tab.
- Check interactions with the browser hash and client router, including percent encoding, `+`, `#`, `&`, Unicode, and long schema URLs. Ensure the schema URL's own query is preserved and the tree pointer remains represented by the pathname.

### 3. Compare measurable outcomes

Use matched time windows before and after a small rollout, and record:

- viewer request count and bytes downloaded (expected to remain broadly unchanged);
- CloudFront cache-hit ratio, origin request count, and origin bytes for the app shell and `/view/...` requests;
- cache entries or cache misses associated with distinct schema URLs, if available from logs or a controlled test;
- the number of logged query strings containing schema URLs before and after;
- successful schema loads, navigation failures, and reports of broken old links.

Do not interpret a fall in logged schema URLs as a fall in incoming traffic. Fragment contents are not visible to CloudFront by design. If source-specific traffic diagnosis is still needed, decide whether to collect an explicit, privacy-reviewed client-side event with a hostname-only or category-level value rather than restoring full source URLs to access logs.

## Decision criteria

Adopt canonical fragment routing if all of the following are true:

- direct route loads, navigation, browser history, and legacy `?url=` links work reliably;
- cache measurements show a meaningful reduction in origin fetches or an operational benefit from fewer cache-key variants, **or** removing full schema URLs from infrastructure logs is a sufficient privacy improvement;
- losing raw schema source URLs in CloudFront logs is acceptable for diagnosis and security operations;
- any needed source-level analytics can be met without retaining full URLs or secrets.

Keep the current mixed behavior if cache reuse does not materially improve and access-log visibility remains necessary, or if fragment/router compatibility is unreliable. Consider changing only the cache policy if that addresses the measured cache issue without changing public links.

## Risks and tradeoffs

- **Reduced observability:** CloudFront, S3 origins, and edge functions cannot inspect the fragment. Rules, metrics, or diagnostics that depend on the source URL in the request query will no longer see it.
- **Compatibility and sharing:** Old bookmarks and third-party links must continue to load. Any external tooling that reads `?url=` may need migration time.
- **Browser history and router behavior:** The hash is now used for schema-source state. Future features that use URL fragments for anchors or routing must account for the `schema-url` fragment format.
- **Privacy is not complete secrecy:** The schema URL remains visible in the browser address bar, browser history, copied links, and client-side code. Fragment routing only keeps it out of the HTTP request to this viewer and its infrastructure logs.
- **No direct request-count reduction:** Fragment routing by itself does not reduce page or asset requests. The favicon reduction proposal addresses that separate request pattern.
- **Cache behavior requires validation:** CloudFront configuration and deployed policy may differ from the repository template. Measure origin requests and cache hits rather than inferring cost from viewer request counts alone.

## Suggested rollout

1. Record baseline cache and logging measurements and verify the live cache policy.
2. Implement fragment output behind a reversible setting or a small, clearly scoped prototype while retaining both input formats.
3. Run routing compatibility checks and compare production or staging cache behavior over matched periods.
4. Decide from the criteria above; if adopted, document the canonical link format and the legacy compatibility window before considering removal of query parsing.

## Scope

This proposal does not change the route implementation, CloudFront configuration, log retention, or client-side analytics. It asks for evidence on those tradeoffs before selecting a routing format.
