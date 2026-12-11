# Proposal: configurable viewer path routing

## Open questions

None currently identified. The proposal owner selected build-time mode configuration and accepted hash routing for all app routes in fragment mode.

## Goal

Make the **viewer navigation path** configurable as a pathname or as a URL fragment. Use fragment routing by default so that different schema views share one HTTP request path instead of appearing as separate CloudFront page paths.

For the example link in which the schema source is an ordinary `?url=` value, the two forms are:

- **Current path mode:** `/view/%23/%23%2Fdefinitions%2FAppSchema/%23%2Fdefinitions%2FAppSchema%2Fproperties%2Fruntime?url=https%3A%2F%2Funpkg.com%2F%40forge%2Fmanifest%40latest%2Fout%2Fschema%2Fmanifest-schema.json`
- **Fragment mode:** `/?url=https%3A%2F%2Funpkg.com%2F%40forge%2Fmanifest%40latest%2Fout%2Fschema%2Fmanifest-schema.json#/view/%23/%23%2Fdefinitions%2FAppSchema/%23%2Fdefinitions%2FAppSchema%2Fproperties%2Fruntime`

The schema source remains in its existing carrier; this proposal changes where the viewer route and selected tree location are represented. In particular, the sample's `?url=` stays outside the fragment. With that URL, all tree views of the same schema request the same document path and query from CloudFront. Different schema URLs can still produce different cache keys because their outer query values differ.

This change does not reduce the number of browser requests by itself. It can consolidate request paths and cache entries for different tree locations of the same schema. Measure origin fetches and cache hits separately from viewer request counts.

## Current behavior

The app uses `BrowserRouter` in `src/BrowserApp.tsx`. `SchemaApp.tsx` routes `/start`, `/view/*`, and `/docs/:id` by pathname. A viewer URL encodes each tree location in `/view/...`; the schema source is usually in `?url=...`. `src/LoadSchema.tsx` also supports a `schema-url` value in the fragment for some source URLs, and currently prefers the query `url` when both are present. Internal navigation preserves both `location.search` and `location.hash` in `src/search-preserving-link.tsx`.

CloudFront's default cache behavior in `templates/cloudfront-site.yaml` forwards query strings. Different pathname routes for different viewer selections can therefore appear as separate request paths. CloudFront's access logs and cache do not receive a URL fragment. In fragment mode, the browser requests the site root (and its outer query, if any); the viewer route after `#` is client-side state. Query values that remain outside the fragment, including the sample's schema `url`, remain visible to CloudFront and can continue to affect cache keys and request logs.

## Proposed behavior

- Add a build-time setting named `VIEW_PATH_ROUTING_MODE` with supported values `fragment` and `path`.
- Default to `fragment` when the setting is unset.
- In fragment mode, encode the SPA route after `#`, for example `/?url=<schema-source>#/view/<tree-path>`.
- In fragment mode, read and preserve the schema source from the outer `window.location.search`; a hash router's `location.search` represents query text inside the fragment and is not the outer `?url=`.
- In path mode, retain the current BrowserRouter URL form, for example `/view/<tree-path>?url=<schema-source>`.
- Use the build-selected mode as the canonical URL format. On startup, automatically convert a valid non-canonical route into the selected mode in both directions: path to fragment when the build uses fragment mode, and fragment to path when the build uses path mode.
- Run route detection and conversion before mounting the router, so the default `/` route cannot redirect an incoming fragment URL to `/start` first.
- Perform canonical conversion with `history.replaceState` (or an equivalent replace operation before router initialization) so it replaces the current history entry and does not trigger a full reload. Preserve the outer schema query, schema source, selected tree location, and `history.state` where applicable.
- In fragment mode, use hash routing for all SPA routes, including `/start` and `/docs/...`; convert old path-based links for those routes to their fragment equivalents as well.
- Do not move the schema source into or out of its existing carrier as part of changing view-path mode. Preserve the sample's outer `?url=` in fragment mode. Preserve compatibility for existing sources currently carried as `#schema-url=...` by defining a non-conflicting representation alongside the fragment route.
- Continue accepting links from either routing mode regardless of the build setting. Convert them to the active mode rather than leaving users at a mixed-format URL.
- Do not let the mode change URL validation, localhost permission behavior, credential rejection, redirects, or schema fetching behavior.

Fragment mode removes view-specific path components from the HTTP request, but it does not remove the outer schema query. Path mode is useful for compatibility and comparing traffic patterns, but each tree route continues to request a distinct path. Automatic client-side conversion cannot change the first request already made for a legacy path URL; it canonicalizes the address and subsequent navigation without another page load.

## Evaluation plan

### 1. Verify infrastructure behavior

- Inspect the deployed CloudFront distribution's effective cache policy and confirm how outer query values and path variants affect cache keys and forwarding.
- Establish whether `/view/...` requests for the same `url=` value currently have materially different cache-hit ratios or origin-fetch rates by tree path. Separate viewer request counts from origin requests and bytes.
- Confirm the access-log fields, retention, and access controls for the active log bucket. The goal is to compare path aggregation; this proposal does not remove schema source query values from logs.

### 2. Verify both configured modes

- Build once with `VIEW_PATH_ROUTING_MODE=fragment`, once with `VIEW_PATH_ROUTING_MODE=path`, and once with the setting omitted. Confirm the omitted setting behaves exactly like fragment mode.
- In fragment mode, verify the browser's HTTP request path is `/` for all viewer tree selections and that the schema source remains in the outer query for ordinary `?url=` links.
- In path mode, confirm the current `/view/...` form is preserved.
- In fragment mode, open a current path-mode link and confirm it is replaced with the corresponding fragment-mode URL without reloading. In path mode, open a fragment-mode link and confirm it is replaced with the equivalent path-mode URL without reloading.
- Confirm conversion runs before the router mounts, replaces the current history entry, preserves schema source and tree selection, and does not create a redirect loop when refreshing the canonical URL.
- Test navigation across properties and definitions, direct loads, refresh, browser back/forward, copied links, and links opened in a new tab.
- Exercise schema URLs with their own query parameters, loopback hosts, external references, and current `schema-url` fragment behavior. Verify percent encoding for `+`, `#`, `&`, Unicode, and long URLs.
- Confirm existing path-based links continue to open, localhost permission remains transient, and credential-bearing URLs remain rejected.
- Verify `/start` and `/docs/...` links in fragment mode, including automatic conversion from old path URLs and navigation between those routes and the viewer.

### 3. Compare measurable outcomes

Use matched time windows before and after enabling fragment mode, grouping by schema source and recording:

- viewer request count and bytes downloaded, expected to remain broadly unchanged;
- number of distinct viewer request paths for a given schema source;
- CloudFront cache-hit ratio, origin request count, and origin bytes for viewer routes;
- cache misses associated with distinct tree paths for the same schema, if available from logs or a controlled test;
- successful schema loads, navigation failures, and reports of broken old links.

Do not interpret fewer distinct paths as fewer viewer requests. Client-side navigation may avoid a document request either way; the expected measurable difference is that direct loads and refreshes for different tree selections use the same request path in fragment mode. Schema source queries remain visible and may continue to divide cache entries by source URL.

## Success criteria

- Both configured modes generate working routes, and fragment mode is the default when the setting is omitted.
- In fragment mode, different tree locations for the same schema request the same HTTP path while preserving the schema source in its existing carrier.
- Existing links from either mode load under either build configuration and are automatically rewritten to the active mode. Rewriting preserves browser history semantics, navigation, and localhost safeguards.
- Measurements confirm whether consolidating viewer paths improves cache reuse or origin request volume. Do not claim that it reduces total viewer request count.
- Operators can select path mode through the documented build setting when they need the existing URL format.

## Risks and tradeoffs

- **Route visibility:** CloudFront, S3 origins, and edge functions cannot inspect the fragment. Logs can still show the outer query, including `?url=`; they will no longer distinguish the selected tree path.
- **Compatibility and sharing:** Existing `/view/...` bookmarks and third-party links must continue to load after fragment mode becomes the default.
- **Browser history and router behavior:** The fragment becomes the SPA route state. Code that also uses hashes must avoid collisions and preserve the `schema-url` compatibility behavior.
- **Query-based cache variation remains:** Different schema source URLs in the outer query may still produce distinct cache keys. This proposal only consolidates view-path variants.
- **First legacy request remains visible:** Client-side rewriting occurs after the browser requests the original URL. A bookmarked path-mode URL opened under a fragment build still generates one request for that old path; subsequent canonical links and navigation use the root path.
- **No direct request-count reduction:** Fragment routing does not remove document, script, stylesheet, or favicon requests. The favicon reduction proposal addresses that separate pattern.
- **Cache behavior requires validation:** CloudFront configuration and deployed policy may differ from the repository template. Measure origin requests and cache hits rather than inferring cost from viewer request counts alone.
- **Configuration drift:** The deployed bundle's selected mode should be identifiable from build/deployment metadata so operators know whether fragment mode is active.

## Suggested rollout

1. Record baseline viewer-path and cache measurements for repeated tree selections of the same schema.
2. Implement the build-time setting with fragment as the default and preserve the schema source's existing carrier.
3. Add bidirectional canonical rewriting for path and fragment URLs, including old `/start`, `/docs/...`, and current `schema-url` fragment links.
4. Verify both build configurations and the unset default, then test conversion, direct loads, navigation, history, and old links.
5. Deploy fragment mode and compare distinct viewer paths, cache behavior, and origin requests over matched periods.
6. Document how to build in path mode and how automatic URL conversion works.

## Scope

This proposal covers viewer route placement, configuration, compatibility, and evaluation. It does not change the schema source URL's routing policy, CloudFront configuration, log retention, client-side analytics, or the schema-fetching security policy.
