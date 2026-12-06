import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { authenticate } from "../middlewares/auth.js";
import { asyncHandler } from "../utils/error.js";

const router = Router();

function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email, role: row.role, farmName: row.farm_name || "" };
}

router.post("/register", asyncHandler(async (req, res) => {
  const { name, email, password, role = "customer", farmName = "" } = req.body;
  if (!name?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ message: "Completa nombre, correo y contraseña." });
  }
  if (!["customer", "seller"].includes(role)) return res.status(400).json({ message: "Tipo de cuenta no válido." });
  if (password.length < 6) return res.status(400).json({ message: "La contraseña debe tener al menos 6 caracteres." });
  if (role === "seller" && !farmName.trim()) return res.status(400).json({ message: "Escribe el nombre de tu finca o negocio." });
  const normalizedEmail = String(email).trim().toLowerCase();
  const [existing] = await req.app.locals.pool.execute("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
  if (existing.length) return res.status(409).json({ message: "Ya existe una cuenta con ese correo." });
  const id = crypto.randomUUID();
  const passwordHash = await bcrypt.hash(password, 12);
  await req.app.locals.pool.execute(
    "INSERT INTO users (id,name,email,password_hash,role,farm_name) VALUES (?, ?, ?, ?, ?, ?)",
    [id, name.trim(), normalizedEmail, passwordHash, role, role === "seller" ? farmName.trim() : null]
  );
  const user = { id, name: name.trim(), email: normalizedEmail, role, farm_name: role === "seller" ? farmName.trim() : "" };
  const token = jwt.sign(publicUser(user), process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "8h" });
  res.status(201).json({ token, user: publicUser(user) });
}));

router.post("/login", asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!email || !password) return res.status(400).json({ message: "Ingresa tu correo y contraseña." });
  const [rows] = await req.app.locals.pool.execute("SELECT * FROM users WHERE email = ?", [email]);
  if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash))) {
    return res.status(401).json({ message: "Correo o contraseña incorrectos." });
  }
  const user = publicUser(rows[0]);
  const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "8h" });
  res.json({ token, user });
}));

router.get("/me", authenticate, asyncHandler(async (req, res) => {
  const [rows] = await req.app.locals.pool.execute("SELECT id,name,email,role,farm_name FROM users WHERE id = ?", [req.user.id]);
  if (!rows.length) return res.status(404).json({ message: "Usuario no encontrado." });
  res.json({ user: publicUser(rows[0]) });
}));

router.put("/password", authenticate, asyncHandler(async (req, res) => {
  const currentPassword = String(req.body.currentPassword || "");
  const newPassword = String(req.body.newPassword || "");
  if (!currentPassword || newPassword.length < 6) {
    return res.status(400).json({ message: "Ingresa tu contraseña actual y una nueva contraseña de al menos 6 caracteres." });
  }

  const pool = req.app.locals.pool;
  const [rows] = await pool.execute("SELECT password_hash FROM users WHERE id = ?", [req.user.id]);
  if (!rows.length) return res.status(404).json({ message: "Usuario no encontrado." });
  if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    return res.status(400).json({ message: "La contraseña actual no es correcta." });
  }
  if (await bcrypt.compare(newPassword, rows[0].password_hash)) {
    return res.status(400).json({ message: "La nueva contraseña debe ser diferente a la actual." });
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await pool.execute("UPDATE users SET password_hash = ? WHERE id = ?", [passwordHash, req.user.id]);
  res.json({ message: "Contraseña actualizada correctamente." });
}));

router.post("/logout", authenticate, (req, res) => res.json({ message: "Sesión cerrada correctamente." }));

export default router;
