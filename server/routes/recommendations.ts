import { Router } from "express";
import { z } from "zod";
import type { RecommendationResponse } from "../../shared/types.js";
import type { CafeRepository } from "../db/repository.js";
import type { GeminiBaristaService } from "../services/geminiBarista.js";

const RecommendationRequestSchema = z.object({
  temperature: z.enum(["hot", "cold", "any"]).default("any"),
  strength: z.enum(["mild", "balanced", "strong", "any"]).default("any"),
  sweetness: z
    .enum(["unsweetened", "low", "medium", "sweet", "any"])
    .default("any"),
  maxBudgetInr: z
    .union([z.number().int().min(50).max(5000), z.null()])
    .optional()
    .default(null),
  mood: z.string().trim().max(120).optional().default(""),
  freeTextPrompt: z.string().trim().max(500).optional().default("")
});

export function createRecommendationsRouter(
  repo: CafeRepository,
  barista: GeminiBaristaService
): Router {
  const router = Router();

  router.post("/", async (req, res, next) => {
    try {
      const parsed = RecommendationRequestSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid recommendation preferences",
          details: parsed.error.flatten()
        });
        return;
      }

      const preferences = parsed.data;
      const availableMenu = await repo.listMenuItems({ onlyAvailable: true });
      if (availableMenu.length === 0) {
        res.status(503).json({
          error: "No menu items are currently available in Cloud SQL."
        });
        return;
      }

      const preferenceId = await repo.savePreferences(preferences);
      const output = await barista.recommend(preferences, availableMenu);

      await repo.saveRecommendations(
        preferenceId,
        output.recommendations,
        output.modelUsed,
        output.source
      );

      const responsePayload: RecommendationResponse = {
        preferenceId,
        source: output.source,
        modelUsed: output.modelUsed,
        summary: output.summary,
        fallbackNotice: output.fallbackNotice,
        recommendations: output.recommendations
      };

      res.json(responsePayload);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
