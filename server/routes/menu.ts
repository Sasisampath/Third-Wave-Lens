import { Router } from "express";
import { z } from "zod";
import type { CafeRepository } from "../db/repository.js";

const MenuQuerySchema = z.object({
  category: z.enum(["hot_coffee", "iced_coffee", "bakery", "specialty"]).optional(),
  temperature: z.enum(["hot", "cold", "room"]).optional(),
  maxPrice: z.coerce.number().int().positive().max(10000).optional(),
  includeUnavailable: z.enum(["true", "false"]).optional()
});

export function createMenuRouter(repo: CafeRepository): Router {
  const router = Router();

  router.get("/", async (req, res, next) => {
    try {
      const parsed = MenuQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid menu query parameters",
          details: parsed.error.flatten()
        });
        return;
      }

      const items = await repo.listMenuItems({
        category: parsed.data.category,
        temperature: parsed.data.temperature,
        maxPriceInr: parsed.data.maxPrice,
        onlyAvailable: parsed.data.includeUnavailable !== "true"
      });

      res.json({
        count: items.length,
        demoNotice:
          "All menu items and prices shown are unverified demonstration data.",
        items
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const idOrSlug = req.params.id?.trim();
      if (!idOrSlug || idOrSlug.length > 100) {
        res.status(400).json({ error: "Invalid menu item identifier." });
        return;
      }

      const item = await repo.getMenuItemByIdOrSlug(idOrSlug);
      if (!item) {
        res.status(404).json({ error: "Menu item not found." });
        return;
      }

      res.json({ item });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
