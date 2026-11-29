-- Migration 003: Integrate Codex generated 3D/WebP products into Cloud SQL catalog
-- Preserves Cappuccino and Butter Croissant, upgrades Iced Latte to Codex's
-- ARKit-validated GLB/USDZ + WebP assets, and adds Codex's 5 additional items.
-- NOTE: Prices, nutrition, and descriptions remain unverified demonstration data.

UPDATE menu_items
SET
  image_path = '/assets/images/products/iced-latte.webp',
  model_glb_path = '/assets/models/generated/iced-latte.glb',
  model_usdz_path = '/assets/models/generated/iced-latte.usdz',
  dimensions_cm = '{"width": 8.0, "depth": 8.0, "height": 16.1}'::jsonb,
  updated_at = NOW()
WHERE slug = 'iced-latte';

INSERT INTO menu_items (
  slug,
  name,
  category,
  temperature,
  intensity,
  sweetness_level,
  price_inr,
  currency,
  short_tagline,
  description,
  tasting_notes,
  allergens,
  calories_kcal,
  serving_size_label,
  image_path,
  model_glb_path,
  model_usdz_path,
  dimensions_cm,
  customisation_options,
  is_available,
  is_demo_data,
  data_source_note
) VALUES
(
  'americano',
  'Americano',
  'hot_coffee',
  'hot',
  'strong',
  'unsweetened',
  210,
  'INR',
  'Crisp double espresso lengthened with hot filtered water',
  'Bold, aromatic espresso pulled fresh and softened with hot water for a clean, zero-milk filter-like cup that highlights single-origin roast clarity.',
  ARRAY['Dark cocoa', 'Roasted walnut', 'Clean finish'],
  ARRAY[]::text[],
  15,
  '250 ml (Regular)',
  '/assets/images/products/americano.webp',
  '/assets/models/generated/americano.glb',
  '/assets/models/generated/americano.usdz',
  '{"width": 12.4, "depth": 9.0, "height": 8.9}'::jsonb,
  '{
    "sizes": [
      {"label": "Regular (250 ml)", "priceDeltaInr": 0},
      {"label": "Large (340 ml)", "priceDeltaInr": 35}
    ],
    "sweetnessOptions": ["Unsweetened", "Light Raw Sugar"],
    "extraShotPriceInr": 45,
    "allowIceLevel": false
  }'::jsonb,
  true,
  true,
  'Unverified demonstration data — price, nutrition, and recipe placeholders for hackathon prototype'
),
(
  'hot-chocolate',
  'Hot Chocolate',
  'specialty',
  'hot',
  'none',
  'medium',
  250,
  'INR',
  'Velvety melted couverture chocolate with steamed milk',
  'Rich single-origin dark chocolate folded into silky microfoamed milk for a comforting, caffeine-free café classic.',
  ARRAY['Dark couverture', 'Velvety cocoa', 'Toasted marshmallow'],
  ARRAY['Dairy'],
  260,
  '250 ml (Regular)',
  '/assets/images/products/hot-chocolate.webp',
  '/assets/models/generated/hot-chocolate.glb',
  '/assets/models/generated/hot-chocolate.usdz',
  '{"width": 12.9, "depth": 8.6, "height": 10.9}'::jsonb,
  '{
    "sizes": [
      {"label": "Regular (250 ml)", "priceDeltaInr": 0},
      {"label": "Large (330 ml)", "priceDeltaInr": 45}
    ],
    "milkOptions": [
      {"label": "Whole Milk", "priceDeltaInr": 0},
      {"label": "Oat Milk", "priceDeltaInr": 50},
      {"label": "Almond Milk", "priceDeltaInr": 50}
    ],
    "sweetnessOptions": ["Classic Cocoa", "Less Sweet"],
    "extraShotPriceInr": 0,
    "allowIceLevel": false
  }'::jsonb,
  true,
  true,
  'Unverified demonstration data — price, nutrition, and recipe placeholders for hackathon prototype'
),
(
  'lemon-iced-tea',
  'Lemon Iced Tea',
  'specialty',
  'cold',
  'mild',
  'low',
  220,
  'INR',
  'Brisk brewed black tea shaken with fresh lemon and ice',
  'Bright, citrus-forward iced tea brewed light and poured over clear ice for warm Chennai afternoons under ₹250.',
  ARRAY['Zesty lemon', 'Crisp black tea', 'Refreshing finish'],
  ARRAY[]::text[],
  95,
  '350 ml (Tall)',
  '/assets/images/products/lemon-iced-tea.webp',
  '/assets/models/generated/lemon-iced-tea.glb',
  '/assets/models/generated/lemon-iced-tea.usdz',
  '{"width": 7.7, "depth": 7.7, "height": 16.0}'::jsonb,
  '{
    "sizes": [
      {"label": "Tall (350 ml)", "priceDeltaInr": 0},
      {"label": "Grande (450 ml)", "priceDeltaInr": 40}
    ],
    "sweetnessOptions": ["Less Sweet", "Unsweetened", "Classic Citrus"],
    "iceLevels": ["Regular Ice", "Light Ice", "Extra Ice"],
    "extraShotPriceInr": 0,
    "allowIceLevel": true
  }'::jsonb,
  true,
  true,
  'Unverified demonstration data — price, nutrition, and recipe placeholders for hackathon prototype'
),
(
  'iced-matcha-latte',
  'Iced Matcha Latte',
  'iced_coffee',
  'cold',
  'balanced',
  'low',
  290,
  'INR',
  'Ceremonial matcha whisked over chilled milk and ice',
  'Vibrant stone-ground green tea whisked smooth and layered over chilled milk with gentle grassy sweetness.',
  ARRAY['Umami green tea', 'Creamy milk', 'Clean sweet finish'],
  ARRAY['Dairy'],
  175,
  '330 ml (Tall)',
  '/assets/images/products/iced-matcha-latte.webp',
  '/assets/models/generated/iced-matcha-latte.glb',
  '/assets/models/generated/iced-matcha-latte.usdz',
  '{"width": 7.6, "depth": 7.6, "height": 14.7}'::jsonb,
  '{
    "sizes": [
      {"label": "Tall (330 ml)", "priceDeltaInr": 0},
      {"label": "Grande (420 ml)", "priceDeltaInr": 50}
    ],
    "milkOptions": [
      {"label": "Chilled Whole Milk", "priceDeltaInr": 0},
      {"label": "Oat Milk", "priceDeltaInr": 50},
      {"label": "Almond Milk", "priceDeltaInr": 50}
    ],
    "sweetnessOptions": ["Unsweetened", "Less Sweet", "Vanilla Drizzle (+₹30)"],
    "iceLevels": ["Regular Ice", "Light Ice"],
    "extraShotPriceInr": 0,
    "allowIceLevel": true
  }'::jsonb,
  true,
  true,
  'Unverified demonstration data — price, nutrition, and recipe placeholders for hackathon prototype'
),
(
  'cheesecake',
  'Classic Cheesecake',
  'bakery',
  'room',
  'none',
  'medium',
  275,
  'INR',
  'Creamy baked cheesecake slice on buttery biscuit crust',
  'Smooth, velvety cream-cheese bake with a lightly toasted digestive base, plated for sharing alongside a hot Americano or Cappuccino.',
  ARRAY['Cultured cream', 'Vanilla bean', 'Toasted biscuit'],
  ARRAY['Dairy', 'Gluten'],
  380,
  '1 Slice (130 g)',
  '/assets/images/products/cheesecake.webp',
  '/assets/models/generated/cheesecake.glb',
  '/assets/models/generated/cheesecake.usdz',
  '{"width": 18.0, "depth": 18.0, "height": 5.6}'::jsonb,
  '{
    "sizes": [
      {"label": "Single Slice (130 g)", "priceDeltaInr": 0}
    ],
    "servingStyles": ["Chilled Slice"],
    "sweetnessOptions": ["Classic Baked"],
    "extraShotPriceInr": 0,
    "allowIceLevel": false
  }'::jsonb,
  true,
  true,
  'Unverified demonstration data — price, nutrition, and recipe placeholders for hackathon prototype'
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  image_path = EXCLUDED.image_path,
  model_glb_path = EXCLUDED.model_glb_path,
  model_usdz_path = EXCLUDED.model_usdz_path,
  dimensions_cm = EXCLUDED.dimensions_cm,
  updated_at = NOW();
