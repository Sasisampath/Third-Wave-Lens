import assert from "node:assert/strict";
import test from "node:test";
import type { MenuItem } from "../shared/types.js";
import { calculateUnitPriceInr } from "../shared/pricing.js";
import { loadConfig } from "../server/config/env.js";
import {
  GeminiBaristaService,
  type GeminiClientAdapter
} from "../server/services/geminiBarista.js";

const SAMPLE_MENU: MenuItem[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    slug: "cappuccino",
    name: "Cappuccino",
    category: "hot_coffee",
    temperature: "hot",
    intensity: "balanced",
    sweetnessLevel: "low",
    priceInr: 240,
    currency: "INR",
    shortTagline: "Velvety microfoam over double espresso",
    description: "Demo cappuccino",
    tastingNotes: ["Hazelnut", "Caramel"],
    allergens: ["Dairy"],
    caloriesKcal: 140,
    servingSizeLabel: "240 ml (Regular)",
    imagePath: "/assets/images/cappuccino.svg",
    modelGlbPath: "/assets/models/cappuccino.glb",
    modelUsdzPath: "/assets/models/cappuccino.usdz",
    dimensionsCm: { width: 9.5, depth: 9.5, height: 9.2 },
    customisationOptions: {
      sizes: [
        { label: "Regular (240 ml)", priceDeltaInr: 0 },
        { label: "Large (320 ml)", priceDeltaInr: 40 }
      ],
      milkOptions: [
        { label: "Whole Milk", priceDeltaInr: 0 },
        { label: "Oat Milk", priceDeltaInr: 50 }
      ],
      sweetnessOptions: ["Unsweetened", "Light Raw Sugar"],
      extraShotPriceInr: 45,
      allowIceLevel: false
    },
    isAvailable: true,
    isDemoData: true,
    dataSourceNote: "Demo data"
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    slug: "iced-latte",
    name: "Iced Latte",
    category: "iced_coffee",
    temperature: "cold",
    intensity: "mild",
    sweetnessLevel: "low",
    priceInr: 260,
    currency: "INR",
    shortTagline: "Chilled espresso over milk and ice",
    description: "Demo iced latte",
    tastingNotes: ["Almond", "Milk chocolate"],
    allergens: ["Dairy"],
    caloriesKcal: 160,
    servingSizeLabel: "330 ml (Tall)",
    imagePath: "/assets/images/iced-latte.svg",
    modelGlbPath: "/assets/models/iced-latte.glb",
    modelUsdzPath: "/assets/models/iced-latte.usdz",
    dimensionsCm: { width: 8.8, depth: 8.8, height: 14.5 },
    customisationOptions: {
      sizes: [
        { label: "Tall (330 ml)", priceDeltaInr: 0 },
        { label: "Grande (420 ml)", priceDeltaInr: 45 }
      ],
      milkOptions: [
        { label: "Chilled Whole Milk", priceDeltaInr: 0 },
        { label: "Oat Milk", priceDeltaInr: 50 }
      ],
      sweetnessOptions: ["Unsweetened", "Less Sweet", "Vanilla Drizzle (+₹30)"],
      iceLevels: ["Regular Ice", "Light Ice"],
      extraShotPriceInr: 45,
      allowIceLevel: true
    },
    isAvailable: true,
    isDemoData: true,
    dataSourceNote: "Demo data"
  }
];

test("calculateUnitPriceInr adds valid customisation deltas only", () => {
  const cappuccino = SAMPLE_MENU[0];
  assert.equal(calculateUnitPriceInr(cappuccino, {}), 240);
  assert.equal(
    calculateUnitPriceInr(cappuccino, {
      size: "Large (320 ml)",
      milk: "Oat Milk",
      extraShot: true
    }),
    240 + 40 + 50 + 45
  );

  const icedLatte = SAMPLE_MENU[1];
  assert.equal(
    calculateUnitPriceInr(icedLatte, {
      sweetness: "Vanilla Drizzle (+₹30)",
      size: "Unknown Size"
    }),
    260 + 30
  );
});

test("GeminiBaristaService filters out hallucinated menuItemIds", async () => {
  const mockAdapter: GeminiClientAdapter = {
    async generateRecommendationsJson() {
      return JSON.stringify({
        summary: "Refreshing cold picks under ₹300.",
        recommendations: [
          {
            menuItemId: "99999999-9999-4999-8999-999999999999",
            rank: 1,
            reason: "Invented Cold Brew Tonic",
            matchScore: 99
          },
          {
            menuItemId: "22222222-2222-4222-8222-222222222222",
            rank: 2,
            reason: "Chilled Iced Latte fits cold, less sweet, under ₹300.",
            matchScore: 94,
            suggestedCustomisation: {
              sweetness: "Less Sweet"
            }
          }
        ]
      });
    }
  };

  const service = new GeminiBaristaService(loadConfig({}), mockAdapter);
  const result = await service.recommend(
    {
      temperature: "cold",
      strength: "any",
      sweetness: "low",
      maxBudgetInr: 300,
      mood: "Refreshed",
      freeTextPrompt: "I want something cold, less sweet and under ₹300."
    },
    SAMPLE_MENU
  );

  assert.equal(result.source, "gemini");
  assert.equal(result.recommendations.length, 1);
  assert.equal(result.recommendations[0].rank, 1);
  assert.equal(result.recommendations[0].menuItem.slug, "iced-latte");
});

test("GeminiBaristaService degrades gracefully when Gemini API fails", async () => {
  const failingAdapter: GeminiClientAdapter = {
    async generateRecommendationsJson() {
      throw new Error("Simulated network failure");
    }
  };

  const service = new GeminiBaristaService(loadConfig({}), failingAdapter);
  const result = await service.recommend(
    {
      temperature: "cold",
      strength: "mild",
      sweetness: "low",
      maxBudgetInr: 300,
      mood: "Refreshed",
      freeTextPrompt: "cold less sweet under 300"
    },
    SAMPLE_MENU
  );

  assert.equal(result.source, "fallback");
  assert.ok(result.fallbackNotice?.includes("Simulated network failure"));
  assert.equal(result.recommendations[0].menuItem.slug, "iced-latte");
});
