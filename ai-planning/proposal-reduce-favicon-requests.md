# Proposal: reduce favicon requests

## Problem

The production HTML is generated with `FaviconsWebpackPlugin` in `webpack.common.js`. The generated page advertises four standard favicon resources: `favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, and `favicon-48x48.png`. The plugin also emits platform-specific assets and metadata.

CloudFront access-log samples show clients fetching all four standard variants for almost every viewer page load. In one five-minute sample, 1,156 `/view/...` requests were accompanied by 4,597 favicon requests. In another, 1,195 viewer requests were accompanied by 4,763 favicon requests. Thus favicon requests accounted for about 80% of the combined viewer-plus-favicon request count in these samples. Browser caching helps repeat visits by the same client, but it does not avoid these first requests from new clients.

## Recommendation

Configure the existing favicon plugin to generate and advertise only its multi-resolution `favicon.ico` output, and disable the other icon platforms. The installed `favicons` library supports selecting a specific generated file by name; the ICO contains multiple resolutions for normal browser use. Keep its current content-hashed asset path so deployments can cache the icon safely.

This should reduce the observed pattern from about four icon requests per viewer page to about one: roughly **75% fewer favicon requests** and about **60% fewer total requests** across a page load plus its icon requests. The actual reduction should be measured after deployment because browsers and crawlers can choose different resources.

## Scope

- Update the `FaviconsWebpackPlugin` options in `webpack.common.js` to select only `favicon.ico` under the standard favicon platform and disable Android, Apple touch/startup, Windows, and Yandex icon sets.
- Confirm the generated `dist/index.html` advertises a single icon resource and that the referenced multi-resolution ICO is emitted.
- Leave the viewer routes, schema-loading behavior, and CloudFront cache policy unchanged.

This removes the generated PWA manifest and platform-specific install/startup icons. The app has no service worker or other PWA behavior in the inspected configuration. If home-screen installation support is a product requirement, retain the needed Apple/Android icon metadata as a separate choice; those assets were not responsible for the four repeated requests visible in the sampled logs.

## Validation

1. Build the site and inspect `dist/index.html` to verify it contains one `rel="icon"` link and no manifest, Apple touch, or other platform icon links.
2. Check that the generated `favicon.ico` is valid and contains the expected multiple resolutions.
3. In a fresh browser profile, load a viewer URL and confirm the browser requests one favicon resource rather than the four current standard variants.
4. After deployment, compare CloudFront log counts for `/view/...` and `/auto/...favicon...` over comparable intervals. Expect approximately one favicon request per fresh page view, subject to browser behavior and cache state.

## Risks and tradeoffs

- Removing platform-specific icon and manifest links may change how the site appears when saved to a mobile home screen or installed. Restore only the required platform assets if that capability matters.
- Some unusual clients may ignore the declared icon and request `/favicon.ico` independently. The proposed output remains a standard ICO to cover that fallback.
- CloudFront request metrics count viewer requests even when the icon is served from an edge cache. The change reduces viewer request count; it does not primarily target origin load or downloaded bytes.
