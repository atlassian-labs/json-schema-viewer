# GitHub issue draft — `vega/vega-lite`

**Repository:** [vega/vega-lite](https://github.com/vega/vega-lite/issues)

**Title:** Have you noticed a source for recent use of the Vega-Lite v5 schema in external viewers?

## Issue body

Hello! I maintain [json-schema.app](https://json-schema.app), a browser-based JSON Schema viewer. I noticed a short-lived increase in visits to viewer pages that loaded the public Vega-Lite v5 schema:

<https://vega.github.io/schema/vega-lite/v5.json>

In representative five-minute CloudFront log samples from December 9–10, 2026, roughly 1,150 viewer page requests referenced that schema. The traffic dropped sharply around 2026-12-10 09:00 UTC. These are counts from my site's logs, not measurements of traffic to `vega.github.io`. The logs don't identify the people or automation behind the visits, and I have not included client IPs or raw request URLs here.

Do you know of any recent Vega-Lite documentation links, integrations, examples, automated consumers, or other sources that might explain a burst of people opening this schema in a separate viewer? If this is better asked in another forum, please point me there.

I don't suspect a problem with the schema itself; I'm trying to understand whether there was a known referral or use case behind the traffic.
