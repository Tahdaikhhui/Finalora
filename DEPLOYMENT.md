# Deployment

## Chosen route (owner instruction)
- Repository: `Tahdaikhhui/Finalora`, default/root branch **`main`**, website files at **repository root**.
- GitHub Pages source: **Deploy from a branch → `main` / (root)**. No Actions deployment workflow (CI only validates), so publishing cannot conflict with branch-root serving.
- `.nojekyll` is included for THIS repo so static files serve as-is.
- Expected URL: **https://tahdaikhhui.github.io/Finalora/**
- Visibility: public repository for free GitHub Pages (owner decision 2026-12-18, superseding earlier private/Pro discussion). The published site is public.
- All asset URLs are relative and routing is hash-based, so the `/Finalora/` base path, direct links and refresh work without rewrites.

## Steps for the owner/parent agent
1. Push this tree to `main` (root = this folder's contents).
2. GitHub → repo Settings → Pages → Source: Deploy from a branch → `main` / (root) → Save.
3. Wait for Pages to publish, then verify the live URL (homepage, studios, a tool operation with a synthetic file, downloads, console, mobile). A push alone is not proof of a live site.
4. Record the deployed commit SHA in release notes.

## Fallbacks (only if Pages is unavailable)
Vercel or Cloudflare Pages can serve the same static root with no code changes. Do not add commercial checkout/accounts to the Pages community edition.
