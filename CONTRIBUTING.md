# Contributing

Thanks for helping Finalora. Ground rules:

1. **No fake functionality.** Every button must work or show an honest unsupported state.
2. **Privacy first.** No uploads, tracking, or new external requests without discussion and PRIVACY.md updates.
3. **Pure logic in `js/lib/`** with Node tests; browser code in `js/tools/` or pages.
4. Run `node --test 'tests/*.test.mjs'` and syntax-check changed JS before opening a PR.
5. Keep the zero-build-step, relative-path, hash-routing constraints (GitHub Pages `main`/root).
6. Accessibility: labels, focus visibility, keyboard paths, reduced-motion respect.
7. Licence: none chosen yet by the owner — contributions are accepted under the understanding that licensing will be decided by the owner; do not add third-party assets without licence records in docs/ASSETS.md.
