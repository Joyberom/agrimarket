import { Router } from "express";
import jwt from "jsonwebtoken";
import { authenticate, authorize } from "../middlewares/auth.js";
import { asyncHandler } from "../utils/error.js";

const router = Router();
router.get("/", authenticate, authorize("admin"), asyncHandler(async (req, res) => {
  const [users] = await req.app.locals.pool.execute(
    "SELECT id,name,email,role,farm_name,created_at FROM users WHERE role<> 'admin' ORDER BY created_at DESC"
  );
  res.json({ users: users.map(user => ({ ...user, farmName: user.farm_name || "" })) });
}));

router.put("/:id", authenticate, asyncHandler(async (req, res) => {
  const isSelf = req.user.id === req.params.id;
  if (!isSelf && req.user.role !== "admin") {
    return res.status(403).json({ message: "No tienes permiso para editar este usuario." });
  }

  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const farmName = String(req.body.farmName || "").trim();
  const role = isSelf ? req.user.role : String(req.body.role || "");
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  if (!name || name.length > 120 || !validEmail || email.length > 180) {
    return res.status(400).json({ message: "Ingresa un nombre y un correo electrónico válidos." });
  }
  if (!["customer", "seller"].includes(role) && !(isSelf && role === "admin")) {
    return res.status(400).json({ message: "El tipo de cuenta no es válido." });
  }
  if (role === "seller" && (!farmName || farmName.length > 180)) {
    return res.status(400).json({ message: "Ingresa el nombre de la finca o negocio (máximo 180 caracteres)." });
  }

  const pool = req.app.locals.pool;
  const [accounts] = await pool.execute(
    "SELECT id,role FROM users WHERE id = ?",
    [req.params.id]
  );
  if (!accounts.length) return res.status(404).json({ message: "Usuario no encontrado." });
  if (accounts[0].role === "admin" && !isSelf) return res.status(404).json({ message: "Usuario no encontrado." });
  if (accounts[0].role === "seller" && role === "customer") {
    const [products] = await pool.execute("SELECT id FROM products WHERE owner_id = ? LIMIT 1", [req.params.id]);
    if (products.length) {
      return res.status(409).json({ message: "Elimina o reasigna los productos publicados antes de cambiar este productor a comprador." });
    }
  }

  const [existing] = await pool.execute(
    "SELECT id FROM users WHERE email = ? AND id <> ?",
    [email, req.params.id]
  );
  if (existing.length) return res.status(409).json({ message: "Ya existe una cuenta con ese correo." });

  try {
    await pool.execute(
      "UPDATE users SET name = ?,email = ?,role = ?,farm_name = ? WHERE id = ?",
      [name, email, role, role === "seller" ? farmName : null, req.params.id]
    );
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "Ya existe una cuenta con ese correo." });
    throw error;
  }

  const user = { id: req.params.id, name, email, role, farmName: role === "seller" ? farmName : "" };
  const token = isSelf
    ? jwt.sign(user, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "8h" })
    : undefined;
  res.json({ user, ...(token ? { token } : {}) });
}));

export default router;
