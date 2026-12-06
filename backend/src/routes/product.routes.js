import { Router } from "express";
import crypto from "node:crypto";
import { authenticate, authorize } from "../middlewares/auth.js";
import { imageUpload, removeUploadedImage } from "../middlewares/upload.js";
import { asyncHandler } from "../utils/error.js";

const router = Router();

async function categoryId(pool, name) {
  const cleanName = name.trim();
  await pool.execute("INSERT IGNORE INTO categories (name) VALUES (?)", [cleanName]);
  const [rows] = await pool.execute("SELECT id FROM categories WHERE name = ?", [cleanName]);
  return rows[0]?.id;
}

function isValidProduct({ name, category, price, unit, tag, inventory }) {
  return typeof name === "string" && name.trim().length > 0 && name.trim().length <= 160 &&
    typeof category === "string" && category.trim().length > 0 && category.trim().length <= 60 &&
    typeof unit === "string" && unit.trim().length > 0 && unit.trim().length <= 80 &&
    typeof tag === "string" && tag.trim().length <= 100 &&
    Number.isFinite(Number(price)) && Number(price) > 0 &&
    Number.isInteger(Number(inventory)) && Number(inventory) >= 0;
}

router.get("/", asyncHandler(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const category = String(req.query.category || "").trim();
  let sql = `SELECT p.id,p.name,c.name AS category,p.price,p.unit,p.farmer,p.image,p.tag,p.inventory,p.owner_id AS ownerId
             FROM products p JOIN categories c ON c.id=p.category_id`;
  const params = [];
  const where = [];
  if (category && category !== "Todos") { where.push("c.name = ?"); params.push(category); }
  if (search) { where.push("(p.name LIKE ? OR p.farmer LIKE ? OR c.name LIKE ?)"); params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  if (where.length) sql += " WHERE " + where.join(" AND ");
  sql += " ORDER BY p.created_at DESC";
  const [rows] = await req.app.locals.pool.execute(sql, params);
  res.json({ products: rows });
}));

router.post("/", authenticate, authorize("admin", "seller"), imageUpload("products"), asyncHandler(async (req, res) => {
  const { name, category, price, unit, farmer, tag = "", inventory = 0 } = req.body;
  if (!isValidProduct({ name, category, price, unit, tag, inventory })) {
    return res.status(400).json({ message: "Revisa nombre, categoría, precio, unidad, etiqueta e inventario." });
  }
  if (!req.file) return res.status(400).json({ message: "Selecciona una foto del producto." });
  const pool = req.app.locals.pool;
  const categoryKey = await categoryId(pool, category);
  const id = crypto.randomUUID();
  const image = `/uploads/products/${req.user.id}/${req.file.filename}`;
  const productFarmer = req.user.role === "seller" ? req.user.farmName || req.user.name : farmer?.trim() || req.user.name;
  await pool.execute(
    "INSERT INTO products (id,name,category_id,price,unit,farmer,image,tag,inventory,owner_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [id, name.trim(), categoryKey, Number(price), unit.trim(), productFarmer, image,
      tag.trim() || null, Number(inventory), req.user.role === "seller" ? req.user.id : null]
  );
  res.status(201).json({ product: { id, name: name.trim(), category: category.trim(), price: Number(price), unit: unit.trim(), farmer: productFarmer, image, tag: tag.trim(), inventory: Number(inventory), ownerId: req.user.role === "seller" ? req.user.id : null } });
}));

router.put("/:id", authenticate, authorize("admin", "seller"), imageUpload("products"), asyncHandler(async (req, res) => {
  const pool = req.app.locals.pool;
  const [rows] = await pool.execute("SELECT owner_id,image FROM products WHERE id = ?", [req.params.id]);
  if (!rows.length) return res.status(404).json({ message: "Producto no encontrado." });
  if (req.user.role === "seller" && rows[0].owner_id !== req.user.id) return res.status(403).json({ message: "No puedes modificar este producto." });
  const { name, category, price, unit, farmer, tag = "", inventory } = req.body;
  if (!isValidProduct({ name, category, price, unit, tag, inventory })) {
    return res.status(400).json({ message: "Revisa nombre, categoría, precio, unidad, etiqueta e inventario." });
  }
  const categoryKey = await categoryId(pool, category);
  const image = req.file ? `/uploads/products/${req.user.id}/${req.file.filename}` : rows[0].image;
  const productFarmer = req.user.role === "seller" ? req.user.farmName || req.user.name : farmer?.trim() || req.user.name;
  await pool.execute(
    "UPDATE products SET name=?,category_id=?,price=?,unit=?,farmer=?,image=?,tag=?,inventory=? WHERE id=?",
    [name.trim(), categoryKey, Number(price), unit.trim(), productFarmer, image, tag.trim() || null, Number(inventory), req.params.id]
  );
  if (req.file && rows[0].image !== image) await removeUploadedImage(rows[0].image);
  res.json({ message: "Producto actualizado.", image });
}));

router.delete("/:id", authenticate, authorize("admin", "seller"), asyncHandler(async (req, res) => {
  const pool = req.app.locals.pool;
  const [rows] = await pool.execute("SELECT owner_id,image FROM products WHERE id = ?", [req.params.id]);
  if (!rows.length) return res.status(404).json({ message: "Producto no encontrado." });
  if (req.user.role === "seller" && rows[0].owner_id !== req.user.id) return res.status(403).json({ message: "No puedes eliminar este producto." });
  await pool.execute("DELETE FROM products WHERE id = ?", [req.params.id]);
  await removeUploadedImage(rows[0].image);
  res.json({ message: "Producto eliminado." });
}));

export default router;
