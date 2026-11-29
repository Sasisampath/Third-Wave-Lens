import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import type {
  DrinkCustomisation,
  MenuItem,
  PreferenceInput,
  RecommendationItem
} from "../../shared/types.js";
import type { AppConfig } from "../config/env.js";

const GeminiSuggestionSchema = z.object({
  summary: z.string().min(1).max(300),
  recommendations: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        rank: z.number().int().min(1).max(10),
        reason: z.string().min(5).max(400),
        matchScore: z.number().int().min(0).max(100),
        suggestedCustomisation: z
          .object({
            size: z.string().optional(),
            milk: z.string().optional(),
            sweetness: z.string().optional(),
            iceLevel: z.string().optional(),
            servingStyle: z.string().optional(),
            extraShot: z.boolean().optional()
          })
          .optional()
      })
    )
    .min(1)
});

export interface BaristaGenerationOutput {
  source: "gemini" | "fallback";
  modelUsed: string;
  summary: string;
  fallbackNotice?: string;
  recommendations: RecommendationItem[];
}

export interface GeminiClientAdapter {
  generateRecommendationsJson(prompt: string): Promise<string>;
}

export class SdkGeminiClientAdapter implements GeminiClientAdapter {
  private readonly ai: GoogleGenAI;

  constructor(private readonly config: AppConfig) {
    if (config.googleApiKey) {
      this.ai = new GoogleGenAI({
        enterprise: config.googleGenAiUseEnterprise,
        apiKey: config.googleApiKey
      });
    } else {
      this.ai = new GoogleGenAI({
        enterprise: config.googleGenAiUseEnterprise,
        project: config.googleCloudProject,
        location: config.googleCloudLocation
      });
    }
  }

  async generateRecommendationsJson(prompt: string): Promise<string> {
    const response = await this.ai.models.generateContent({
      model: this.config.geminiModel,
      contents: prompt,
      config: {
        temperature: 0.3,
        maxOutputTokens: 1024,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  menuItemId: { type: Type.STRING },
                  rank: { type: Type.INTEGER },
                  reason: { type: Type.STRING },
                  matchScore: { type: Type.INTEGER },
                  suggestedCustomisation: {
                    type: Type.OBJECT,
                    properties: {
                      size: { type: Type.STRING },
                      milk: { type: Type.STRING },
                      sweetness: { type: Type.STRING },
                      iceLevel: { type: Type.STRING },
                      servingStyle: { type: Type.STRING },
                      extraShot: { type: Type.BOOLEAN }
                    }
                  }
                },
                required: ["menuItemId", "rank", "reason", "matchScore"]
              }
            }
          },
          required: ["summary", "recommendations"]
        },
        systemInstruction: [
          "You are the Third Wave Lens AI Barista for a specialty café in Chennai.",
          "Recommend items ONLY from the verified menu catalog provided in JSON.",
          "NEVER invent menuItemId values, item names, prices, or availability.",
          "Only use menuItemId strings verbatim from the input catalog.",
          "Respect budget, temperature, strength, sweetness, and mood preferences.",
          "Keep reasons warm, concise, and tailored to specialty coffee craftsmanship."
        ].join(" ")
      }
    });

    if (!response.text) {
      throw new Error("Gemini returned an empty response.");
    }
    return response.text;
  }
}

export function getGeminiAuthMode(
  config: AppConfig
): "enterprise-adc" | "express-api-key" | "unconfigured" {
  if (config.googleApiKey) {
    return "express-api-key";
  }
  if (config.googleCloudProject && config.googleGenAiUseEnterprise) {
    return "enterprise-adc";
  }
  return "unconfigured";
}

/**
 * Deterministic scoring engine used ONLY when Gemini is unavailable or fails
 * verification, ensuring graceful degradation without inventing items.
 */
export function buildFallbackRecommendations(
  preferences: PreferenceInput,
  menuItems: MenuItem[]
): RecommendationItem[] {
  const promptLower = preferences.freeTextPrompt.toLowerCase();

  const inferredCold =
    preferences.temperature === "cold" ||
    promptLower.includes("cold") ||
    promptLower.includes("iced") ||
    promptLower.includes("chill");
  const inferredHot =
    preferences.temperature === "hot" ||
    promptLower.includes("hot") ||
    promptLower.includes("warm");
  const inferredLessSweet =
    preferences.sweetness === "low" ||
    preferences.sweetness === "unsweetened" ||
    promptLower.includes("less sweet") ||
    promptLower.includes("unsweet");

  const scored = menuItems.map((item) => {
    let score = 60;
    const reasons: string[] = [];

    if (inferredCold && item.temperature === "cold") {
      score += 25;
      reasons.push("chilled over ice for a crisp refreshment");
    } else if (inferredHot && item.temperature === "hot") {
      score += 25;
      reasons.push("served hot with velvety steamed microfoam");
    } else if (preferences.temperature === "any") {
      score += 10;
    }

    if (
      preferences.strength !== "any" &&
      item.intensity === preferences.strength
    ) {
      score += 10;
      reasons.push(`${item.intensity} espresso intensity`);
    }

    if (inferredLessSweet && (item.sweetnessLevel === "low" || item.sweetnessLevel === "unsweetened")) {
      score += 10;
      reasons.push("naturally low in sweetness");
    }

    if (
      typeof preferences.maxBudgetInr === "number" &&
      item.priceInr <= preferences.maxBudgetInr
    ) {
      score += 12;
      reasons.push(`comfortably within your ₹${preferences.maxBudgetInr} budget at ₹${item.priceInr}`);
    } else if (
      typeof preferences.maxBudgetInr === "number" &&
      item.priceInr > preferences.maxBudgetInr
    ) {
      score -= 30;
    }

    if (item.category === "bakery" && promptLower.includes("pastry")) {
      score += 20;
      reasons.push("flaky pastry pairing");
    }

    const suggestedCustomisation: DrinkCustomisation = {};
    if (item.customisationOptions.sizes?.[0]) {
      suggestedCustomisation.size = item.customisationOptions.sizes[0].label;
    }
    if (inferredLessSweet && item.customisationOptions.sweetnessOptions?.length) {
      suggestedCustomisation.sweetness =
        item.customisationOptions.sweetnessOptions.find((s) =>
          s.toLowerCase().includes("unsweet") || s.toLowerCase().includes("less")
        ) ?? item.customisationOptions.sweetnessOptions[0];
    }

    const finalScore = Math.max(25, Math.min(98, score));
    const reasonText =
      reasons.length > 0
        ? `${item.name} is ${reasons.join(", ")}.`
        : `${item.name} offers ${item.shortTagline.toLowerCase()}.`;

    return {
      menuItem: item,
      matchScore: finalScore,
      reason: reasonText,
      suggestedCustomisation
    };
  });

  scored.sort((a, b) => b.matchScore - a.matchScore);

  return scored.slice(0, 3).map((entry, idx) => ({
    rank: idx + 1,
    menuItem: entry.menuItem,
    reason: entry.reason,
    matchScore: entry.matchScore,
    suggestedCustomisation: entry.suggestedCustomisation
  }));
}

export class GeminiBaristaService {
  constructor(
    private readonly config: AppConfig,
    private readonly adapter?: GeminiClientAdapter
  ) {}

  async recommend(
    preferences: PreferenceInput,
    menuItems: MenuItem[]
  ): Promise<BaristaGenerationOutput> {
    if (menuItems.length === 0) {
      return {
        source: "fallback",
        modelUsed: this.config.geminiModel,
        summary: "No available menu items were found in the database.",
        recommendations: []
      };
    }

    if (this.config.skipGemini && !this.adapter) {
      const fallbackItems = buildFallbackRecommendations(preferences, menuItems);
      return {
        source: "fallback",
        modelUsed: "demo-fallback-matcher",
        summary:
          "Curated café picks matched from our menu (demo fallback mode).",
        fallbackNotice:
          "Demo fallback active — matched deterministically from the menu while live Gemini inference is paused.",
        recommendations: fallbackItems
      };
    }

    const catalogForPrompt = menuItems.map((item) => ({
      menuItemId: item.id,
      name: item.name,
      category: item.category,
      temperature: item.temperature,
      intensity: item.intensity,
      sweetnessLevel: item.sweetnessLevel,
      priceInr: item.priceInr,
      tastingNotes: item.tastingNotes,
      servingSizeLabel: item.servingSizeLabel,
      customisationOptions: item.customisationOptions
    }));

    const promptPayload = {
      customerPreferences: preferences,
      verifiedDatabaseMenu: catalogForPrompt
    };

    const client = this.adapter ?? new SdkGeminiClientAdapter(this.config);

    try {
      const rawJson = await client.generateRecommendationsJson(
        JSON.stringify(promptPayload)
      );
      const parsedJson: unknown = JSON.parse(rawJson);
      const validated = GeminiSuggestionSchema.parse(parsedJson);

      const menuById = new Map(menuItems.map((item) => [item.id, item]));
      const seen = new Set<string>();
      const verifiedItems: RecommendationItem[] = [];

      for (const candidate of validated.recommendations) {
        const dbItem = menuById.get(candidate.menuItemId);
        if (!dbItem || seen.has(dbItem.id)) {
          continue;
        }
        seen.add(dbItem.id);
        verifiedItems.push({
          rank: verifiedItems.length + 1,
          menuItem: dbItem,
          reason: candidate.reason,
          matchScore: candidate.matchScore,
          suggestedCustomisation: candidate.suggestedCustomisation ?? {}
        });
      }

      if (verifiedItems.length === 0) {
        throw new Error(
          "Gemini response contained no valid menuItemId matching the database."
        );
      }

      return {
        source: "gemini",
        modelUsed: this.config.geminiModel,
        summary: validated.summary,
        recommendations: verifiedItems
      };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      const fallbackItems = buildFallbackRecommendations(preferences, menuItems);

      return {
        source: "fallback",
        modelUsed: `${this.config.geminiModel} (fallback-active)`,
        summary:
          "Here are our closest café picks from the verified menu while live Gemini inference is unavailable.",
        fallbackNotice: `Live Gemini call fell back to deterministic menu matching: ${errMsg}`,
        recommendations: fallbackItems
      };
    }
  }
}
