# Approved branding update — 29 November 2026

The user supplied original Third Wave Coffee references IMG_9888.PNG (splash), IMG_9889.PNG (home), IMG_9890.PNG (menu), TWC_logo_without_R-01.png, and images.jpeg (Google Cloud mark). These take precedence over the earlier visual direction below.

- Primary navy #243949; warm cream #FFEBC9; background #F5F1EE; gold #CCAD84; white cards #FFFFFF.
- Use the original supplied logos unchanged, at their original proportions. Welcome/splash hierarchy: Third Wave Coffee logo, Third Wave Lens, Powered by Google Cloud with the supplied Cloud mark.
- White rounded menu cards, real product photographs, All/Hot/Cold/Food filters, prominent View in AR and Add to Order actions.
- Keep existing screen flow, preference/customisation handlers and 8th Wall tracking/placement. AR changes are visual styling; new model support is confined to the product ID/asset boundary.
- Only available backend menu records with reachable assets enter the product UI. Retain database IDs/prices; no invented frontend catalogue.
- Independent hackathon concept, demo menu data, simulated orders. No wallet, payment, profile, loyalty or screenshot backgrounds.
- Priority: working output, stable build, brand alignment, visual polish.

---

# DESIGN.md — Third Wave Lens Visual & Spatial Experience

## Aesthetic Direction

Third Wave Lens is designed as a warm, editorial specialty-coffee digital menu inspired by Third Wave Coffee—avoiding generic dark-neon AI templates in favor of tactile café warmth, crisp hierarchy, and effortless thumb-reach mobile ergonomics.

## Color Tokens (`src/styles/theme.css`)

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--bg-shell` | `#FAF6F0` | Warm oat-cream mobile canvas |
| `--bg-card` | `#FFFFFF` | Elevated product & customisation cards |
| `--bg-soft` | `#F4ECE0` | Subtle steamed-milk containers & pills |
| `--bg-espresso` | `#1E1712` | Primary roasted-espresso ink & primary buttons |
| `--accent-copper` | `#B86B35` | Crema-copper primary discovery & AR actions |
| `--accent-sage` | `#2F5D47` | Verified Cloud SQL / AI match pills |
| `--border-warm` | `#E5DACB` | Soft paper-like card dividers |

## Typography

- **Display Serif:** `Fraunces` (editorial café headings, product titles, order references)
- **UI Sans:** `Plus Jakarta Sans` (preference chips, tasting notes, pricing, controls)

## Mobile-First Screen Flow (Screens 01–06)

1. **Screen 01 — Welcome (`WelcomeScreen.tsx`):** Hero brand card, "Discover with AI. Experience with AR.", "Powered by Google Cloud", live DB connectivity badge, and two primary actions (*Find my perfect coffee*, *Explore the menu*).
2. **Screen 02 — AI Barista (`AiBaristaScreen.tsx`):** Thumb-friendly chips for temperature, strength, sweetness, budget (INR), and mood, plus free-text prompt with one-tap sample cravings.
3. **Screen 03 — Personalised Recommendations (`RecommendationsScreen.tsx`):** Ranked Gemini recommendations with match percentage, bespoke pairing reason, tasting notes, price, and demo-data disclosure.
4. **Screen 04 — Product Details (`ProductDetailScreen.tsx`):** Interactive 3D preview stage, *View in AR on Your Table* CTA, tasting notes, customisation selector (size, milk, sweetness, ice level / serving style, extra shot), and simulated order confirmation button.
5. **Screen 05 — AR Experience (`ArExperienceScreen.tsx`):** Full-height `<model-viewer>` stage configured with `ar`, `ar-modes="webxr scene-viewer quick-look"`, `ar-scale="fixed"`, `src` (`.glb`), and `ios-src` (`.usdz`), plus graceful placeholder guidance until production 3D models land from `feat/3d-ar-assets`.
6. **Screen 06 — Order Confirmation (`OrderConfirmationScreen.tsx`):** Displays generated `TWL-YYYYMMDD-XXXX` reference, simulation disclaimer, itemized customisation breakdown, and a *Verify Saved Order* button querying `GET /api/orders/:id`.
