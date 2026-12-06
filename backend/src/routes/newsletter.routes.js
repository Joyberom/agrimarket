import { Router } from "express";
import { asyncHandler } from "../utils/error.js";
const router = Router();
router.post("/subscribe", asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ message: "Ingresa un correo válido." });
  await req.app.locals.pool.execute("INSERT IGNORE INTO newsletter_subscriptions (email) VALUES (?)", [email]);
  res.status(201).json({ message: "Tu correo quedó registrado para recibir novedades." });
}));
export default router;
