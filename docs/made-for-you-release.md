# Made for You 1.2

Built on the tracking and challenges branches. This release adds no schema changes. Review and approve the prerequisites separately before production rollout.

## Preview and rollback

Set NEXT_PUBLIC_MADE_FOR_YOU=1 at build time. Signed-in personalization uses NEXT_PUBLIC_TRACKING=1 and the 1.0 private diary. Challenges are independently controlled by NEXT_PUBLIC_CHALLENGES. Remove NEXT_PUBLIC_MADE_FOR_YOU and rebuild to restore the previous home and Discover experience.

For a local demo only, use the 1.1 loopback setup with NEXT_PUBLIC_TRACKING=preview and NEXT_PUBLIC_MADE_FOR_YOU=1 in both processes. The sample account shares one temporary database, reset on restart. Open / for Alex's sample activity and /?guest=1 for the guest hero. The demo navigation still offers Quick Log in both views. Never configure the sample database on a hosted build.

## What determines each section

- Continue uses the same private progress calculation as Library. Up to 12 active titles reopen Quick Log. TV selections check aired episodes before proposing the next one.
- The current month follows local calendar dates. Only dated completions, rewatches and episodes up to today contribute. Distinct days count once. Undated history, starts, catch-up and saves do not count.
- The most recently recorded completion or rewatch with a title and no rating or at least 3/5 seeds recommendations. Movies and TV use TMDB, anime uses AniList, books use author lookup. Only a format and provider ID go to the related-title action. Results fall back to public popular and curated titles when no matches are available.
- Public shelves contain no user data. The client filters out tracked titles and repeated provider IDs within each format. Movie and book adaptations can both appear. Discover also excludes titles already in Trending and Popular from the additional rows.
- Forgotten saves are at least 30 days old, oldest first. Hidden gems are English-language movies at least a year old rated 7.3 or higher with 120 to 1,000 TMDB votes. The book row uses the curated adaptations from 1.1.
- Coming soon uses upcoming movie and TV premiere dates over the next 75 days. The first ten reserve up to five per format and fill unused slots in date order. Saves are private. Release dates can change.

## Review

Test a new account, a returning account, and a signed-out visitor on a hosted review build. Check sign-out clears the personalized UI. Verify Ask, mood shortcuts, title links, episode logging, undo, saves and the month boundary. Compare home and Discover mobile performance and check that Vercel receives only generic interaction events. The local sample suppresses analytics.
