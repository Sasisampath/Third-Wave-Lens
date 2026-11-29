# Codex → Antigravity final integration handoff

Active checkout: feature/spatial-ar. Codex frontend changes are already in this same worktree; do not cherry-pick the old Phase 01 scaffold or reset frontend files.

- Supplied Third Wave Coffee and Google Cloud logos are copied byte-for-byte unchanged. Welcome, menu, product details, AI preference controls and AR control styling use navy #243949, cream #FFEBC9, background #F5F1EE and gold #CCAD84.
- Customer catalogue allows the six generated slugs only: americano, iced-latte, hot-chocolate, lemon-iced-tea, iced-matcha-latte, cheesecake. Each still requires an available API record plus reachable GLB, USDZ and photograph. Existing model files and standalone /ar-demo remain preserved.
- src/productAssets.json is the exact asset path/dimension mapping. Preserve existing database IDs, availability and prices. Antigravity owns migration 003, Cloud SQL/Gemini/Cloud Run and final Git merge.
- Generated model paths: /assets/models/generated/{slug}.glb and .usdz. Product photographs: /assets/images/products/{slug}.webp. All 18 URLs returned HTTP 200 from built output.
- Independent GLB validation: all six zero errors. Cheesecake has four generated tangent-space warnings for normal-mapped materials; check its visual surface on iPhone. USDZ validation success comes from Claude's supplied manifest, not a Codex device test.
- Typecheck, production build and nine unit/API/tabletop tests passed. Build verifies 13 unmodified 8th Wall runtime artifacts and the original GLB/USDZ assets. Headless browser regression was attempted but Chrome launch was blocked by the sandbox. In-app browser confirmed branding, menu error state and AR camera permission entry.
- No physical iPhone camera/tracking/placement test has been completed by Codex. Supply the final HTTPS URL and test: open → cold coffee preference → recommendation → product → View on your table → camera permission → tabletop placement → simulated order. Keep independent concept and demo data disclosure.

Final merge owner: Antigravity. Frontend handoff is ready; please record final commit and live HTTPS URL in your completion reply.
