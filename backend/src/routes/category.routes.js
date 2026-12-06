import { Router } from "express";
import { authenticate, authorize } from "../middlewares/auth.js";
import { asyncHandler } from "../utils/error.js";

const router = Router();

router.get("/", asyncHandler(async (req, res) => {
  const [categories] = await req.app.locals.pool.execute("SELECT id,name FROM categories ORDER BY name");
  res.json({ categories });
}));

router.post("/", authenticate, authorize("admin", "seller"), asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name || name.length > 60) return res.status(400).json({ message: "La categoría debe tener entre 1 y 60 caracteres." });
  await req.app.locals.pool.execute("INSERT IGNORE INTO categories (name) VALUES (?)", [name]);
  const [rows] = await req.app.locals.pool.execute("SELECT id,name FROM categories WHERE name=?", [name]);
  res.status(201).json({ category: rows[0] });
}));

export default router;
