-- Migration 001: Initial schema for Third Wave Lens
-- Requires PostgreSQL 13+ (Cloud SQL target: POSTGRES_18)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('hot_coffee', 'iced_coffee', 'bakery', 'specialty')),
  temperature TEXT NOT NULL CHECK (temperature IN ('hot', 'cold', 'room')),
  intensity TEXT NOT NULL CHECK (intensity IN ('mild', 'balanced', 'strong', 'none')),
  sweetness_level TEXT NOT NULL CHECK (sweetness_level IN ('unsweetened', 'low', 'medium', 'sweet')),
  price_inr INTEGER NOT NULL CHECK (price_inr > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  short_tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  tasting_notes TEXT[] NOT NULL DEFAULT '{}',
  allergens TEXT[] NOT NULL DEFAULT '{}',
  calories_kcal INTEGER,
  serving_size_label TEXT NOT NULL,
  image_path TEXT NOT NULL,
  model_glb_path TEXT NOT NULL,
  model_usdz_path TEXT NOT NULL,
  dimensions_cm JSONB NOT NULL DEFAULT '{}'::jsonb,
  customisation_options JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_available BOOLEAN NOT NULL DEFAULT true,
  is_demo_data BOOLEAN NOT NULL DEFAULT true,
  data_source_note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customer_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  temperature_pref TEXT NOT NULL DEFAULT 'any' CHECK (temperature_pref IN ('hot', 'cold', 'any')),
  strength_pref TEXT NOT NULL DEFAULT 'any' CHECK (strength_pref IN ('mild', 'balanced', 'strong', 'any')),
  sweetness_pref TEXT NOT NULL DEFAULT 'any' CHECK (sweetness_pref IN ('unsweetened', 'low', 'medium', 'sweet', 'any')),
  max_budget_inr INTEGER CHECK (max_budget_inr IS NULL OR max_budget_inr > 0),
  mood TEXT,
  free_text_prompt TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preference_id UUID NOT NULL REFERENCES customer_preferences(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL CHECK (rank > 0),
  reason TEXT NOT NULL,
  match_score INTEGER NOT NULL CHECK (match_score BETWEEN 0 AND 100),
  suggested_customisation JSONB NOT NULL DEFAULT '{}'::jsonb,
  model_used TEXT NOT NULL,
  generation_source TEXT NOT NULL CHECK (generation_source IN ('gemini', 'fallback')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_reference TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL DEFAULT 'Café Guest',
  table_label TEXT,
  status TEXT NOT NULL DEFAULT 'SIMULATED_CONFIRMED' CHECK (status IN ('SIMULATED_CONFIRMED', 'SIMULATED_PREPARING', 'CANCELLED')),
  total_inr INTEGER NOT NULL CHECK (total_inr >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  is_simulated BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES menu_items(id),
  item_name_snapshot TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 20),
  unit_price_inr INTEGER NOT NULL CHECK (unit_price_inr >= 0),
  customisation JSONB NOT NULL DEFAULT '{}'::jsonb,
  line_total_inr INTEGER NOT NULL CHECK (line_total_inr >= 0)
);

CREATE INDEX IF NOT EXISTS idx_menu_items_available ON menu_items (is_available, category);
CREATE INDEX IF NOT EXISTS idx_recommendations_preference ON recommendations (preference_id, rank);
CREATE INDEX IF NOT EXISTS idx_orders_reference ON orders (order_reference);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id);
