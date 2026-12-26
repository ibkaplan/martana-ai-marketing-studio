# Platform status (verified from official docs, Dec 2026 — re-check before each integration)
| Platform | API | Works without review? | Restriction |
|---|---|---|---|
| Facebook Pages | Graph API `/{page}/videos` | Yes for Pages you admin while the app is in Development mode | Public/other users: App Review (`pages_manage_posts`) + Business Verification. **Groups: no API, manual only.** |
| Instagram | Graph API Reels (`media` → `media_publish`) | Own Business/Creator account in Development mode | App Review for `instagram_content_publish`; video must be on a public HTTPS URL |
| TikTok | Content Posting API | Only private (SELF_ONLY) posts | Public posting needs TikTok audit; URL upload needs verified domain |
| YouTube / Shorts | Data API `videos.insert` | Uploads allowed but locked private | Compliance audit to unlock; ~1,600 quota units/upload of 10,000/day |
| Pinterest | API v5 | Trial: pins visible only to you | Standard access review |
Sources: developers.facebook.com/docs/instagram-platform/content-publishing · developers.tiktok.com/doc/content-posting-api-get-started · developers.google.com/youtube/v3/guides/quota_and_compliance_audits · developers.pinterest.com/docs/key-concepts/access-tiers
