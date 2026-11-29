import { Router } from "express";
import { z } from "zod";
import { CafeRepository, OrderValidationError } from "../db/repository.js";

const CustomisationSchema = z
  .object({
    size: z.string().trim().max(80).optional(),
    milk: z.string().trim().max(80).optional(),
    sweetness: z.string().trim().max(80).optional(),
    iceLevel: z.string().trim().max(80).optional(),
    servingStyle: z.string().trim().max(80).optional(),
    extraShot: z.boolean().optional(),
    notes: z.string().trim().max(240).optional()
  })
  .default({});

const CreateOrderSchema = z.object({
  customerName: z.string().trim().min(1).max(80).default("Café Guest"),
  tableLabel: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(300).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().uuid("menuItemId must be a valid UUID"),
        quantity: z.number().int().min(1).max(20),
        customisation: CustomisationSchema
      })
    )
    .min(1, "Order must contain at least one item")
    .max(20)
});

export function createOrdersRouter(repo: CafeRepository): Router {
  const router = Router();

  router.post("/", async (req, res, next) => {
    try {
      const parsed = CreateOrderSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid simulated order payload",
          details: parsed.error.flatten()
        });
        return;
      }

      const order = await repo.createSimulatedOrder(parsed.data);
      res.status(201).json({
        message:
          "Simulated order saved to PostgreSQL. No real payment or café dispatch occurred.",
        order
      });
    } catch (error) {
      if (error instanceof OrderValidationError) {
        res.status(400).json({ error: error.message });
        return;
      }
      next(error);
    }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const idOrRef = req.params.id?.trim();
      if (!idOrRef || idOrRef.length > 80) {
        res.status(400).json({ error: "Invalid order ID or reference." });
        return;
      }

      const order = await repo.getOrderByIdOrReference(idOrRef);
      if (!order) {
        res.status(404).json({ error: "Order not found." });
        return;
      }

      res.json({ order });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
