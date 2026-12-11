# CloudFront traffic investigation — 2026-12-11

## Summary

The traffic change in the CloudFront dashboard is a real, abrupt drop in requests and downloaded bytes, beginning around **2026-12-10 09:00 UTC** (20:00 AEDT). It is not accompanied by a corresponding increase in 4xx errors.

Representative CloudFront access logs show that the preceding high traffic consisted mostly of requests to the viewer's `/view/...` routes and four generated favicon variants for each viewed route. Nearly all sampled viewer requests asked the viewer to load the same public schema, `vega.github.io/schema/vega-lite/v5.json`. The sampled requests returned HTTP 200 and came from many distinct client IPs. This looks like repeated browser-like visits or browser automation using the viewer, but the available evidence does **not** identify the operator or explain why the traffic stopped.

This evidence does not support calling the spike an attack by itself. It does establish that URL-level logging is already available, and it narrows the investigation to a burst of viewer page loads rather than a broad scan of unrelated paths.

## Scope and evidence

I inspected the live CloudFront distribution `E2LM6EIHUKJUXG`, its CloudFormation configuration, CloudWatch metrics, and six representative compressed access-log objects from S3. The log samples cover two normal/high-traffic five-minute chunks on December 9, two high-traffic chunks just before the drop on December 10, and two low-traffic chunks just after it. I counted paths, response codes, query parameter names, source hostnames, referrer hosts, and distinct client IPs. The report omits client IPs and raw query values.

The live distribution is enabled and deployed. Its standard access logging is enabled to the `cdn/` prefix in the stack's log bucket. Query strings are forwarded, so CloudFront logs include the viewer's `url` parameter; cookies are not included. The repository template agrees with the live logging configuration. No Web ACL is attached to this distribution.

## What changed

CloudWatch `AWS/CloudFront` request counts were around **70,000 requests per hour** through the day before the change. The hourly series falls from approximately **62,000 requests at 08:00 UTC** on December 10 to approximately **1,300 at 09:00 UTC**, then to hundreds or fewer per hour. The downloaded-byte metric drops at the same time. The screenshot's 4xx error rate is near zero, and CloudWatch's six-hour 4xx rate remained 0.0% over the examined interval. 5xx rates were low, with only small isolated spikes.

The access logs independently show the transition:

| Sample | Logged requests | Path mix and result |
| --- | ---: | --- |
| Dec 9, 12:31 UTC (`...2026-12-09-12.cab27209.gz`) | 5,960 | About 1,195 `/view/...` requests and 4,763 `/auto/...favicon...` requests; almost all HTTP 200 |
| Dec 10, 08:51 UTC (`...2026-12-10-08.540de665.gz`) | 5,755 | About 1,156 viewer requests and 4,597 generated favicon requests; all HTTP 200 |
| Dec 10, 08:56 UTC (`...2026-12-10-08.6875d136.gz`) | 4,900 | About 983 viewer requests and 3,914 generated favicon requests; all HTTP 200 |
| First small log chunk after the drop (`...2026-12-10-08.3c26c8cc.gz`) | 8 | Six viewer requests; all HTTP 200 |
| Following low-traffic chunk (`...2026-12-10-09.d613fe97.gz`) | 12 | Seven viewer requests; 11 HTTP 200 and one redirect |

The exact counts are per selected log objects, not full-hour totals. CloudFront standard log delivery is asynchronous, and the object names identify delivery intervals rather than a guaranteed complete real-time stream.

## What the requests look like

- The main viewer URL paths are `/view/...` routes containing encoded JSON Schema pointers. Their query strings include a `url` parameter.
- In the two high-traffic samples, **1,194 of 1,195** and **980 of 983** viewer requests, respectively, referenced the host `vega.github.io`. The sampled source was the public Vega-Lite v5 schema.
- Roughly four `/auto/<generated-id>favicon...` requests accompany each viewer request. Their referrer is the corresponding `json-schema.app/view/...` page. These account for most of the raw CloudFront request count and appear to be browser-generated icon requests associated with the viewer page.
- Viewer requests had no referrer in the sampled logs. User agents were predominantly Chrome-like browser user agents on Linux. Each five-minute high-traffic object had roughly 1,000–1,200 distinct client IPs, with no single IP responsible for more than about 0.3% of requests in the largest sample.
- Sampled HTTP statuses were overwhelmingly 200. The normal-period objects each included ten `000` status rows; these are a small minority and do not explain the traffic volume or the sudden drop.

Taken together, the combination of viewer-route loads, a repeated public schema source, browser-style user agents, and the associated icon requests is consistent with many browser-like clients visiting the viewer. It could be real users, an automated browser/crawler, a preview service, or generated traffic. The logs do not distinguish those possibilities conclusively. The sudden stop could reflect an external referral or automation ending; there is no evidence here of a CloudFront-side outage causing it.

## How to continue diagnosing

1. **Inspect the full interval around the change.** Query the `cdn/` S3 logs from about 08:30–09:30 UTC on December 10, grouped into one-minute or five-minute buckets by path class, status, user-agent family, referrer host, edge location, and schema-source hostname. This will show whether the change was simultaneous across clients and whether another path or source replaced the earlier traffic.
2. **Check the app's traffic sources.** Compare the interval with analytics, known embedding or preview integrations, referral traffic, search indexing, and any deployment or DNS changes. The requests' lack of a referrer makes ordinary referrer attribution incomplete.
3. **Use Athena for repeatable queries.** Create an Athena table over `s3://<logging-bucket>/cdn/` using CloudFront's standard log format, partition or filter by date, and query grouped path patterns without selecting raw client IPs or full query strings. Avoid exporting raw `cs-uri-query` values broadly: this app's `url` parameter can contain user-supplied schema URLs.
4. **Retain and protect the logs deliberately.** The current logging bucket has no lifecycle expiration in the repository template. Set a retention period that meets the investigation need, and keep bucket access restricted because request URLs and IP addresses can be sensitive. Consider a separate sanitized analytics dataset for longer-term counts.
5. **Add controls only if the pattern returns or impacts service.** Since no Web ACL is attached, AWS WAF could provide rate-based controls and additional request visibility. First define acceptable behavior and a threshold using the observed page-load pattern; a global limit could block legitimate users behind shared networks. The current evidence alone does not justify blocking this traffic.

## Conclusions and limitations

The best-supported explanation is a temporary burst of viewer page loads for the same public Vega-Lite schema, each generating several icon requests. The count drop is abrupt, appears in both CloudWatch and the S3 access logs, and is not associated with elevated 4xx errors. The samples are enough to identify request paths and traffic shape, but not enough to attribute the clients or prove intent. A complete Athena aggregation over the interval and correlation with referral/analytics data would be the next useful step if the pattern recurs.
