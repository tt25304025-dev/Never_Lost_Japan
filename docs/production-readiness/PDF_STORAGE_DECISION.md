# PDF storage and infrastructure decision

Official sources checked on 10 December 2026. Currency is USD, before tax. The 727 unique PDFs occupy about 10.10 GiB, or 10.85 decimal GB. The 808 physical copies occupy about 12.72 GiB. The complete recovered Drive inventory contains 1,937 live video objects totalling 210,336,513,804 bytes, or 195.89 GiB, at the recorded inventory snapshot. The snapshot establishes historical size; it was read locally without listing or downloading media from Drive.

| Provider | Storage and requests | Private reader delivery | Decision |
| --- | --- | --- | --- |
| R2 Standard | 10 GB-month, 1 million Class A and 10 million Class B requests per month included. Standard list prices for additional operations are $4.50/million A and $0.36/million B. Internet egress is free. Effective maximum object about 4.995 TiB. Subscription checkout is required. | Private bucket plus a short S3 GET grant, scoped CORS and byte ranges. Signed URLs are bearer capabilities usable until expiry. A Worker binding can enforce current policy per request and stream ranges when immediate server-side revocation is necessary. | Preferred for a rights-cleared subset when an owner-approved R2 subscription exists. The full collection exceeds the storage allowance. |
| Supabase Storage | Free plan includes 1 GB file storage, separate 5 GB cached and uncached egress allocations and a 50 MB maximum upload size per file. Pro starts at $25/mo with 100 GB storage, higher upload limits and storage overage listed at about $0.021/GB. | Private bucket with RLS, authenticated downloads or timed signed GET URLs. Revocation must account for existing signed URLs and caches. Check CORS, range requests and PDF.js on the chosen hosted endpoint before publishing. | Suitable for a small authorized test set. Full PDF collection requires more storage than Free includes. |
| Google Drive | Standard consumer account offers 15 GB shared across Drive, Gmail and Photos. Quotas and available storage depend on the actual owner and Google Cloud project. Drive's published individual file limit is 5 TB subject to account storage. Download calls consume quota. Google documents newer request-tier rollout dates and a 1 TiB/day egress threshold it reports as currently unenforced. | Use Google-account ACLs for an official preview. API delivery of blobs requires an authorized principal, a successful `capabilities.canDownload` check and an official range GET. Provider authorization and user approval remain independent. | Keep as the original source. Wide protected delivery requires a confirmed access model and acceptable provider terms. |

[Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/) · [R2 limits](https://developers.cloudflare.com/r2/platform/limits/) · [R2 subscription](https://developers.cloudflare.com/r2/get-started/) · [R2 signed URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) · [R2 Worker range options](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/)

[Supabase pricing](https://supabase.com/pricing) · [Upload limits](https://supabase.com/docs/guides/storage/uploads/file-limits) · [Storage buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals) · [Storage access control](https://supabase.com/docs/guides/storage/security/access-control)

[Google storage allowance](https://support.google.com/drive/answer/9312312) · [Drive file limits](https://support.google.com/drive/answer/37603) · [Drive download and range API](https://developers.google.com/workspace/drive/api/guides/manage-downloads) · [Drive quotas](https://developers.google.com/workspace/drive/api/guides/quotas)

The full PDF set averages roughly 0.85 decimal GB above R2 Standard's allowance before growth and rounding. If it were the account's only R2 usage, the illustrative rounded storage overage is roughly $0.015 for a steady month at the December rate and $0.0185 under the new subscription rate effective 1 January 2027. Existing subscriptions transition later according to Cloudflare's schedule. The video plus unique PDF snapshot would occupy about 221.18 decimal GB if copied together. That would imply roughly 212 rounded billable GB-months, about $3.18 at the December rate or $3.92 at the new rate, before request charges. This is a capacity estimate. Current provider bills and available quotas are unknown. [Cloudflare pricing and rounding](https://developers.cloudflare.com/r2/pricing/)

## Delivery and rights

Keep `MediaProvider` as the adapter boundary. Once the owner authorizes a private test object and confirms billing, test delivery of that object only. For PDF reading verify `application/pdf`, `206`, `Content-Range`, `Content-Length`, `Accept-Ranges`, CORS-exposed response headers and an expired-grant recovery path. For video verify seek and resume via the provider's range requests, an interrupted stream and a ban before requesting a fresh grant. Use direct signed ranges if a short revocation window is acceptable. If each request must check current approval, measure a streaming Worker path with an R2 binding and an explicitly authorized fixture. Keep private bytes and signed URLs outside service-worker caches. Download responses need separate attachment permissions and safe filenames.

Drive preview enforces provider ACLs after an application grant and requires the viewer to have the authorized Google account. Use official Drive API access only if a permitted server or user principal exists. Guard each byte request if using a proxy and never copy a restricted file or alter its sharing to make playback possible. Retain the resource code as the client identifier and keep the stored Drive ID server-side.

Existing admin resource search shows review, repair and publication status. Record separate rights evidence for publication, reading or playback, and download before using an authorized database change to make a resource eligible. The publication toggle remains guarded. `download_allowed` defaults to false. Publishing metadata does not configure a delivery provider. The current real Drive and filesystem providers deny delivery. Synthetic viewing uses a small authenticated MP4 with native byte ranges and an opaque, resource-scoped two-minute grant. The download action still returns the existing WebM fixture. A ban prevents new range requests immediately. Already delivered bytes can still be played. Any production video adapter will need independently verified streaming and range behavior. An already downloaded copy cannot be revoked.

## Traffic and cost model

Assume 150 DAU, a 30-day month, 25 simultaneous video users at peak, and 1.5 viewing hours per daily video user. API counts include application and media authorization requests. Database RPC estimates assume two per Worker API request on average. Real authenticated flows can use additional Auth and database calls. One completed PDF transfer is modelled at 15 MB. Video transfer uses decimal units and excludes overhead.

| Metric | Low | Medium | High |
| --- | ---: | ---: | ---: |
| Daily video users | 15 | 35 | 60 |
| Video bitrate | 1 Mbps | 2 Mbps | 3 Mbps |
| Video GB per day | 10.1 | 47.3 | 121.5 |
| Video GB per month | 304 | 1,418 | 3,645 |
| Throughput at 25 simultaneous streams | 25 Mbps | 50 Mbps | 75 Mbps |
| Worker API requests/day at 15, 30 or 60 per DAU | 2,250 | 4,500 | 9,000 |
| Database RPCs/day, estimated | 4,500 | 9,000 | 18,000 |
| PDFs downloaded/day | 25 | 75 | 150 |
| PDF transfer GB/month | 11.25 | 33.75 | 67.5 |
| Provider video reads/day at 24, 60 or 120 range requests per viewer | 360 | 2,100 | 7,200 |

The app-only estimates fit the Workers Free request ceiling of 100,000 per day. Static assets served directly by Cloudflare do not invoke the Worker. Measure the 10 ms free Worker CPU limit and account-specific throttles with hosted smoke traffic when authorized. At the highest scenario 270,000 API requests per 30 days, a mean uncached Supabase response near 19 KB would consume 5 GB, before additional database responses or Auth traffic. Free authentication allows 50,000 MAU and free database capacity is 500 MB per project. Track database size, logs, usage and free-project capacity first. A full PDF collection exceeds free storage and even the low PDF-delivery model exceeds a 5 GB monthly allocation. Video delivery is the largest bandwidth component. Actual provider request counts depend on ranges, seek patterns and retries. [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [Supabase billing quotas](https://supabase.com/docs/guides/platform/billing-on-supabase)
