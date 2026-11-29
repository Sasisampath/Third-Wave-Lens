-- Migration 002: Seed demonstration menu (Cappuccino, Iced Latte, Butter Croissant)
-- NOTE: All prices, calories, and specifications below are clearly marked as
-- unverified demonstration data until an official Third Wave Coffee menu is verified.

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
  'cappuccino',
  'Cappuccino',
  'hot_coffee',
  'hot',
  'balanced',
  'low',
  240,
  'INR',
  'Velvety microfoam over rich double-shot espresso',
  'A classic Third Wave-inspired balanced espresso crafted with freshly pulled double ristretto shots, steamed whole milk, and a silky microfoam dome. Unsweetened by default to highlight natural caramel sweetness.',
  ARRAY['Roasted hazelnut', 'Dark chocolate', 'Sweet caramel'],
  ARRAY['Dairy'],
  140,
  '240 ml (Regular)',
  '/assets/images/cappuccino.svg',
  '/assets/models/cappuccino.glb',
  '/assets/models/cappuccino.usdz',
  '{"width": 14.2, "depth": 14.2, "height": 8.8}'::jsonb,
  '{
    "sizes": [
      {"label": "Regular (240 ml)", "priceDeltaInr": 0},
      {"label": "Large (320 ml)", "priceDeltaInr": 40}
    ],
    "milkOptions": [
      {"label": "Whole Milk", "priceDeltaInr": 0},
      {"label": "Oat Milk", "priceDeltaInr": 50},
      {"label": "Almond Milk", "priceDeltaInr": 50},
      {"label": "Skim Milk", "priceDeltaInr": 0}
    ],
    "sweetnessOptions": ["Unsweetened", "Light Raw Sugar", "Classic Sweet"],
    "extraShotPriceInr": 45,
    "allowIceLevel": false
  }'::jsonb,
  true,
  true,
  'Unverified demonstration data — price, nutrition, and recipe placeholders for hackathon prototype'
),
(
  'iced-latte',
  'Iced Latte',
  'iced_coffee',
  'cold',
  'mild',
  'low',
  260,
  'INR',
  'Chilled espresso poured over cold milk and crystal ice',
  'Smooth double-shot espresso layered over chilled milk and clear ice cubes. Clean, refreshing, and naturally low in sweetness—ideal for warm Chennai afternoons or focused café sessions.',
  ARRAY['Toasted almond', 'Milk chocolate', 'Crisp finish'],
  ARRAY['Dairy'],
  160,
  '330 ml (Tall)',
  '/assets/images/iced-latte.svg',
  '/assets/models/iced-latte.glb',
  '/assets/models/iced-latte.usdz',
  '{"width": 8.8, "depth": 8.8, "height": 14.5}'::jsonb,
  '{
    "sizes": [
      {"label": "Tall (330 ml)", "priceDeltaInr": 0},
      {"label": "Grande (420 ml)", "priceDeltaInr": 45}
    ],
    "milkOptions": [
      {"label": "Chilled Whole Milk", "priceDeltaInr": 0},
      {"label": "Oat Milk", "priceDeltaInr": 50},
      {"label": "Almond Milk", "priceDeltaInr": 50}
    ],
    "sweetnessOptions": ["Unsweetened", "Less Sweet", "Vanilla Drizzle (+₹30)"],
    "iceLevels": ["Regular Ice", "Light Ice", "Extra Ice"],
    "extraShotPriceInr": 45,
    "allowIceLevel": true
  }'::jsonb,
  true,
  true,
  'Unverified demonstration data — price, nutrition, and recipe placeholders for hackathon prototype'
),
(
  'butter-croissant',
  'Butter Croissant',
  'bakery',
  'room',
  'none',
  'low',
  210,
  'INR',
  'Flaky golden laminated pastry baked with cultured butter',
  'Hand-laminated Viennoiserie with honeycomb crumb, crisp golden layers, and rich cultured butter aroma. Served warm on request to pair cleanly with a Cappuccino or Iced Latte.',
  ARRAY['Cultured butter', 'Toasted brioche', 'Flaky honeyed crust'],
  ARRAY['Gluten', 'Dairy'],
  310,
  '1 Piece (95 g)',
  '/assets/images/butter-croissant.svg',
  '/assets/models/butter-croissant.glb',
  '/assets/models/butter-croissant.usdz',
  '{"width": 15.0, "depth": 8.5, "height": 5.8}'::jsonb,
  '{
    "sizes": [
      {"label": "Single Pastry (95 g)", "priceDeltaInr": 0}
    ],
    "servingStyles": ["Warmed in Oven", "Room Temperature"],
    "sweetnessOptions": ["As Baked (Classic)"],
    "extraShotPriceInr": 0,
    "allowIceLevel": false
  }'::jsonb,
  true,
  true,
  'Unverified demonstration data — price, nutrition, and recipe placeholders for hackathon prototype'
)
ON CONFLICT (slug) DO NOTHING;
