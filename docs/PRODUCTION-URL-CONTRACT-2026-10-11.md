# Canonical production URL contract — 11 October 2026

The web product stays at https://oneclickwebsitedesignfactory.com/ and /dashboard. Cookie authentication, signed ChatGPT consent, verification/reset callbacks and payment returns stay on that origin. The native MCP service uses https://mcp.oneclickwebsitedesignfactory.com/mcp; its OAuth issuer is https://oneclickwebsitedesignfactory.com/api/auth and its resource audience is the exact MCP URL. There is no separate app or API public hostname.

The web gateway forwards /api, /.well-known and /health to the internal backend service without caching or SPA fallback. The exact /chatgpt/connect application route outranks the existing static /chatgpt/* information route. The www host redirects to the apex with status 308 and preserves the path/query. The apex remains a reversible Worker Route over the preserved provider origin; it must not become a Worker Custom Domain while that origin is the rollback path.

Production config files are preparation templates, not deployment receipts. Backend activation flags remain false and its production D1 placeholder must be replaced only after a separate production database has been provisioned, all additive migrations applied, and the frozen source reconciled. Build the web assets with VITE_BACKEND_PROVIDER=cloudflare. Do not bind the review/staging databases to production.

Live Cloudflare readback at 09:42 UTC confirmed an active zone and matching public nameservers nick.ns.cloudflare.com / ullis.ns.cloudflare.com. The current apex remains a proxied CNAME to websitedesignfactory.lovable.app. IONOS mail records are retained. New canonical MCP binding points to the existing Basic runtime; it does not enable Full Mode.

## Publisher update procedure (29 December 2026)

The 1.1.0 candidate retains the server key `one-click`. It declares mixed access, dynamic registration, the production resource audience and the `oneclick:full` scope for account authorisation. The published 1.0.3 manifest and anonymous workers.dev connection remain unchanged. The owned hostname currently also serves Basic. The native production template targets a separate Worker, `oneclick-chatgpt-native-production`, with public routes and preview URLs disabled. The default `wrangler.jsonc` still targets Basic. At the approved cutover, bind only the owned MCP hostname to the accepted native Worker and preserve the previous binding for rollback. Never enable native tools on the published Basic Worker. Live tools can become available automatically after a scan.

1. Run `npm run check`. Inspect the production issuer, registration, consent and token endpoints against the deployed account service. Confirm an unauthenticated Basic draft and the complete signed account connection, including revocation and reconnection. Never substitute a review issuer or database.
2. Resolve the commerce and reviewer gates in the [launch document](NATIVE-FULL-MODE-LAUNCH-2026-10-10.md). After acceptance, generate the upload from the tested commit with `git archive --format=zip --output=../one-click-1.1.0.zip HEAD:release-candidate/1.1.0`. Check both dotfiles, the logo and onboarding skill at their declared paths. Keep credentials out of this archive.
3. In the existing publisher entry choose Upload new version. Compare the entire uploaded connection under MCP, then choose Stage Update. Verify the domain if requested, connect the dedicated reviewer account under Staged and inspect scan findings. Preserve the current endpoint throughout. Discard a faulty staged update.
4. Keep publication separate. Check anonymous Basic, Full Mode and reconnection on the accepted version before considering retirement of any endpoint.

See [OpenAI's staged MCP procedure](https://developers.openai.com/plugins/deploy/submission) and [OAuth configuration](https://developers.openai.com/plugins/build/plugins).

Release still depends on the source MFA administrator recovery, OneClick-owned Google OAuth roundtrip, actual inbox/payment-return acceptance, frozen migration reconciliation, final live payment permissions, production-domain rollback, remaining actual native UI acceptance, and publisher approval. No template or unit test waives these gates.

Validation of this patch: 39 backend tests, 8 gateway/URL contract tests, 60 native checks, a Cloudflare-provider website build and generated service-worker routing checks pass. The canonical Basic alias passed HTTP/MCP/policy/support smoke. This remains preparation plus Basic-domain publication, not completed Full Mode release.
