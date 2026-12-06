import { Router } from "express";
import crypto from "node:crypto";
import { authenticate, authorize } from "../middlewares/auth.js";
import { imageUpload, removeUploadedImage } from "../middlewares/upload.js";
import { asyncHandler } from "../utils/error.js";

const router = Router();

function publicFields(row) {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    content: row.content,
    image: row.image,
    productId: row.product_id,
    productName: row.product_name,
    inventory: row.inventory,
    startsAt: row.starts_at,
    publishUntil: row.publish_until,
    hideWhenOutOfStock: Boolean(row.hide_when_out_of_stock),
    active: Boolean(row.active)
  };
}

const selectNews = `SELECT n.id,n.title,n.summary,n.content,n.image,n.product_id,
  DATE_FORMAT(n.starts_at,'%Y-%m-%dT%H:%i') AS starts_at,
  DATE_FORMAT(n.publish_until,'%Y-%m-%dT%H:%i') AS publish_until,
  n.hide_when_out_of_stock,n.active,n.created_at,n.updated_at,p.name AS product_name,p.inventory
  FROM news_articles n LEFT JOIN products p ON p.id=n.product_id`;

function dateTimeValue(value, required = false) {
  if (!value) {
    if (required) throw Object.assign(new Error("La fecha de inicio no es válida."), { status: 400, expose: true });
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || Number.isNaN(new Date(value).getTime())) {
    throw Object.assign(new Error("Usa fechas de publicación válidas."), { status: 400, expose: true });
  }
  return `${value.replace("T", " ")}:00`;
}

async function validateLinkedProduct(pool, productId, hideWhenOutOfStock) {
  if (hideWhenOutOfStock && !productId) {
    throw Object.assign(new Error("Selecciona un producto si deseas ocultar la noticia cuando no tenga existencias."), { status: 400, expose: true });
  }
  if (!productId) return;
  const [products] = await pool.execute("SELECT id FROM products WHERE id=?", [productId]);
  if (!products.length) throw Object.assign(new Error("El producto relacionado no existe."), { status: 400, expose: true });
}

router.get("/", asyncHandler(async (req, res) => {
  const [rows] = await req.app.locals.pool.execute(
    `${selectNews}
     WHERE n.active=TRUE AND n.starts_at<=NOW()
       AND (n.publish_until IS NULL OR n.publish_until>=NOW())
       AND (n.hide_when_out_of_stock=FALSE OR (n.product_id IS NOT NULL AND p.inventory>0))
     ORDER BY n.starts_at DESC`
  );
  res.json({ news: rows.map(publicFields) });
}));

router.get("/management", authenticate, authorize("admin"), asyncHandler(async (req, res) => {
  const [rows] = await req.app.locals.pool.execute(`${selectNews} ORDER BY n.created_at DESC`);
  res.json({ news: rows.map(publicFields) });
}));

router.post("/", authenticate, authorize("admin"), imageUpload("news"), asyncHandler(async (req, res) => {
  const { title, summary, content, productId = "", startsAt, publishUntil = "", hideWhenOutOfStock = "false", active = "false" } = req.body;
  if (!title?.trim() || !summary?.trim() || !content?.trim()) return res.status(400).json({ message: "Completa título, resumen y contenido de la noticia." });
  if (title.trim().length > 180 || summary.trim().length > 320) return res.status(400).json({ message: "El título o resumen supera la longitud permitida." });
  if (!req.file) return res.status(400).json({ message: "Selecciona una imagen para la noticia." });
  const startsAtValue = dateTimeValue(startsAt);
  const publishUntilValue = dateTimeValue(publishUntil);
  if (startsAtValue && publishUntilValue && publishUntilValue < startsAtValue) return res.status(400).json({ message: "La fecha final debe ser posterior a la fecha inicial." });
  await validateLinkedProduct(req.app.locals.pool, productId, hideWhenOutOfStock === "true");
  const id = crypto.randomUUID();
  const image = `/uploads/news/${req.user.id}/${req.file.filename}`;
  await req.app.locals.pool.execute(
    `INSERT INTO news_articles
      (id,title,summary,content,image,product_id,starts_at,publish_until,hide_when_out_of_stock,active,author_id)
     VALUES (?,?,?,?,?,?,COALESCE(?,NOW()),?,?,?,?)`,
    [id,title.trim(),summary.trim(),content.trim(),image,productId || null,startsAtValue,publishUntilValue,hideWhenOutOfStock === "true",active === "true",req.user.id]
  );
  res.status(201).json({ id, message: "Noticia creada." });
}));

router.put("/:id", authenticate, authorize("admin"), imageUpload("news"), asyncHandler(async (req, res) => {
  const pool = req.app.locals.pool;
  const [rows] = await pool.execute("SELECT image FROM news_articles WHERE id=?", [req.params.id]);
  if (!rows.length) return res.status(404).json({ message: "Noticia no encontrada." });
  const { title, summary, content, productId = "", startsAt, publishUntil = "", hideWhenOutOfStock = "false", active = "false" } = req.body;
  if (!title?.trim() || !summary?.trim() || !content?.trim()) return res.status(400).json({ message: "Completa título, resumen y contenido de la noticia." });
  const startsAtValue = dateTimeValue(startsAt);
  const publishUntilValue = dateTimeValue(publishUntil);
  if (startsAtValue && publishUntilValue && publishUntilValue < startsAtValue) return res.status(400).json({ message: "La fecha final debe ser posterior a la fecha inicial." });
  await validateLinkedProduct(pool, productId, hideWhenOutOfStock === "true");
  const image = req.file ? `/uploads/news/${req.user.id}/${req.file.filename}` : rows[0].image;
  await pool.execute(
    `UPDATE news_articles SET title=?,summary=?,content=?,image=?,product_id=?,starts_at=COALESCE(?,NOW()),publish_until=?,
       hide_when_out_of_stock=?,active=? WHERE id=?`,
    [title.trim(),summary.trim(),content.trim(),image,productId || null,startsAtValue,publishUntilValue,hideWhenOutOfStock === "true",active === "true",req.params.id]
  );
  if (req.file && rows[0].image !== image) await removeUploadedImage(rows[0].image);
  res.json({ message: "Noticia actualizada." });
}));

router.delete("/:id", authenticate, authorize("admin"), asyncHandler(async (req, res) => {
  const [rows] = await req.app.locals.pool.execute("SELECT image FROM news_articles WHERE id=?", [req.params.id]);
  if (!rows.length) return res.status(404).json({ message: "Noticia no encontrada." });
  await req.app.locals.pool.execute("DELETE FROM news_articles WHERE id=?", [req.params.id]);
  await removeUploadedImage(rows[0].image);
  res.json({ message: "Noticia eliminada." });
}));

export default router;
