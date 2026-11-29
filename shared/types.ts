export type MenuCategory = "hot_coffee" | "iced_coffee" | "bakery" | "specialty";
export type MenuTemperature = "hot" | "cold" | "room";
export type MenuIntensity = "mild" | "balanced" | "strong" | "none";
export type SweetnessLevel = "unsweetened" | "low" | "medium" | "sweet";

export interface CustomisationChoice {
  label: string;
  priceDeltaInr: number;
}

export interface CustomisationOptions {
  sizes?: CustomisationChoice[];
  milkOptions?: CustomisationChoice[];
  servingStyles?: string[];
  sweetnessOptions?: string[];
  iceLevels?: string[];
  extraShotPriceInr?: number;
  allowIceLevel?: boolean;
}

export interface DimensionsCm {
  width: number;
  depth: number;
  height: number;
}

export interface MenuItem {
  id: string;
  slug: string;
  name: string;
  category: MenuCategory;
  temperature: MenuTemperature;
  intensity: MenuIntensity;
  sweetnessLevel: SweetnessLevel;
  priceInr: number;
  currency: string;
  shortTagline: string;
  description: string;
  tastingNotes: string[];
  allergens: string[];
  caloriesKcal: number | null;
  servingSizeLabel: string;
  imagePath: string;
  modelGlbPath: string;
  modelUsdzPath: string;
  dimensionsCm: DimensionsCm;
  customisationOptions: CustomisationOptions;
  isAvailable: boolean;
  isDemoData: boolean;
  dataSourceNote: string;
}

export interface PreferenceInput {
  temperature: "hot" | "cold" | "any";
  strength: "mild" | "balanced" | "strong" | "any";
  sweetness: "unsweetened" | "low" | "medium" | "sweet" | "any";
  maxBudgetInr: number | null;
  mood: string;
  freeTextPrompt: string;
}

export interface DrinkCustomisation {
  size?: string;
  milk?: string;
  sweetness?: string;
  iceLevel?: string;
  servingStyle?: string;
  extraShot?: boolean;
  notes?: string;
}

export interface RecommendationItem {
  rank: number;
  menuItem: MenuItem;
  reason: string;
  matchScore: number;
  suggestedCustomisation: DrinkCustomisation;
}

export interface RecommendationResponse {
  preferenceId: string;
  source: "gemini" | "fallback";
  modelUsed: string;
  summary: string;
  fallbackNotice?: string;
  recommendations: RecommendationItem[];
}

export interface OrderItemInput {
  menuItemId: string;
  quantity: number;
  customisation: DrinkCustomisation;
}

export interface CreateOrderInput {
  customerName: string;
  tableLabel?: string;
  notes?: string;
  items: OrderItemInput[];
}

export interface OrderItemRecord {
  id: string;
  menuItemId: string;
  itemNameSnapshot: string;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
  customisation: DrinkCustomisation;
}

export interface OrderRecord {
  id: string;
  orderReference: string;
  customerName: string;
  tableLabel: string | null;
  status: "SIMULATED_CONFIRMED" | "SIMULATED_PREPARING" | "CANCELLED";
  totalInr: number;
  currency: string;
  isSimulated: boolean;
  notes: string | null;
  createdAt: string;
  items: OrderItemRecord[];
}

export interface HealthStatus {
  status: "ok" | "degraded";
  service: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    connected: boolean;
    mode: "cloud-sql-connector" | "postgres-url" | "unconfigured";
    latencyMs?: number;
    error?: string;
  };
  gemini: {
    configured: boolean;
    authMode: "enterprise-adc" | "express-api-key" | "unconfigured";
    model: string;
  };
}
