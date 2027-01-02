# 1.3 · Your entertainment identity

Start from the signed-in profile or CraveShelf and open My diary. The diary shows completed works, rewatches and individual episodes by experienced date. Saved and started items stay in tracking. Undated and catch-up records contribute only to lifetime counts. Genres count unique works. Missing Cravelist tags are resolved in the background by provider ID for signed-in diary entries. Successful catalog matches are cached for 30 days without account details. The chart reports coverage and lets users retry incomplete results. A series counts once toward unique titles and each watched episode counts separately.

## Review

Run `pnpm test`, `pnpm exec tsc --noEmit`, `pnpm lint` and `pnpm build` on a clean checkout with the reviewed flags and `NEXT_PUBLIC_IDENTITY=1`. The database tests use disposable PGlite instances.

For a local sample, set `IDENTITY_DEMO=1` in development and open `/diary`. Only the diary editor uses the sample. Its drafts save to browser storage. The rest of the app uses its existing configuration. Do not enable the demo on hosted environments.

Check pinning, editing, unpinning, moving a title to first, the month boundary, individual publication switches and both PNG exports. Verify that unpublishing removes the section for a second viewer. The public preview shows only the new sections. The existing public profile remains in place. Totals are a manually refreshed snapshot. Private notes and dated logs never enter profile rows. A Favorite Four image can include private pins when explicitly exported.

## Release gate

After review, apply the additive profile_sections migration before enabling NEXT_PUBLIC_IDENTITY=1 with tracking enabled. Verify authenticated saves, public and private profile views and revocation against separate accounts. Disable the build flag and redeploy for UI rollback. Previously published rows remain public under their policies until unpublished or access is revoked.
