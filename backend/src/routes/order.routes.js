import { Router } from "express";
import crypto from "node:crypto";
import { authenticate, authorize } from "../middlewares/auth.js";
import { asyncHandler } from "../utils/error.js";

const router = Router();

router.post("/", authenticate, asyncHandler(async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (!items.length) return res.status(400).json({ message: "La canasta está vacía." });
  const connection = await req.app.locals.pool.getConnection();
  try {
    await connection.beginTransaction();
    const grouped = new Map();
    for (const item of items) {
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) throw Object.assign(new Error("Cantidad no válida."), { status: 400, expose: true });
      const [rows] = await connection.execute("SELECT id,name,price,inventory,owner_id FROM products WHERE id=?", [item.id]);
      if (!rows.length) throw Object.assign(new Error("Hay un producto que ya no existe."), { status: 400, expose: true });
      const product = rows[0];
      if (Number(product.inventory) < quantity) throw Object.assign(new Error(`No hay existencias suficientes de ${product.name}.`), { status: 400, expose: true });
      const [stockUpdate] = await connection.execute(
        "UPDATE products SET inventory=inventory-? WHERE id=? AND inventory>=?",
        [quantity, product.id, quantity]
      );
      if (stockUpdate.affectedRows !== 1) {
        throw Object.assign(new Error(`No hay existencias suficientes de ${product.name}.`), { status: 400, expose: true });
      }
      const key = product.owner_id || "market";
      if (!grouped.has(key)) grouped.set(key, { sellerId: product.owner_id || null, items: [] });
      grouped.get(key).items.push({ id: product.id, name: product.name, quantity, price: Number(product.price) });
    }
    const created = [];
    for (const [key, group] of grouped) {
      const total = group.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
      const id = `AG-${crypto.randomUUID().replace(/-/g,"").slice(0,10).toUpperCase()}`;
      await connection.execute(
        "INSERT INTO orders (id,customer_id,seller_id,status,total) VALUES (?, ?, ?, 'Recibido', ?)",
        [id, req.user.id, group.sellerId, total]
      );
      for (const item of group.items) {
        await connection.execute(
          "INSERT INTO order_items (order_id,product_id,name,quantity,price) VALUES (?, ?, ?, ?, ?)",
          [id, item.id, item.name, item.quantity, item.price]
        );
      }
      created.push({ id, total, status: "Recibido" });
    }
    await connection.commit();
    res.status(201).json({ orders: created });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

router.get("/my", authenticate, asyncHandler(async (req, res) => {
  const [orders] = await req.app.locals.pool.execute(
    "SELECT o.id,o.status,o.total,o.created_at,u.name AS customer,u.email FROM orders o JOIN users u ON u.id=o.customer_id WHERE o.customer_id=? ORDER BY o.created_at DESC",
    [req.user.id]
  );
  for (const order of orders) {
    const [items] = await req.app.locals.pool.execute(
      "SELECT oi.product_id AS id,oi.name,oi.quantity,oi.price,p.image FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?",
      [order.id]
    );
    order.items = items;
  }
  res.json({ orders });
}));

router.get("/", authenticate, authorize("admin"), asyncHandler(async (req, res) => {
  const [orders] = await req.app.locals.pool.execute(
    "SELECT o.id,o.status,o.total,o.created_at,u.name AS customer,u.email FROM orders o JOIN users u ON u.id=o.customer_id ORDER BY o.created_at DESC"
  );
  for (const order of orders) {
    const [items] = await req.app.locals.pool.execute(
      "SELECT oi.product_id AS id,oi.name,oi.quantity,oi.price,p.image FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?",
      [order.id]
    );
    order.items = items;
  }
  res.json({ orders });
}));

router.get("/seller", authenticate, authorize("seller"), asyncHandler(async (req, res) => {
  const [orders] = await req.app.locals.pool.execute(
    "SELECT o.id,o.status,o.total,o.created_at,u.name AS customer,u.email FROM orders o JOIN users u ON u.id=o.customer_id WHERE o.seller_id=? ORDER BY o.created_at DESC",
    [req.user.id]
  );
  for (const order of orders) {
    const [items] = await req.app.locals.pool.execute(
      "SELECT oi.product_id AS id,oi.name,oi.quantity,oi.price,p.image FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=? AND p.owner_id=?",
      [order.id, req.user.id]
    );
    order.items = items;
  }
  res.json({ orders });
}));

router.patch("/:id/status", authenticate, authorize("admin", "seller"), asyncHandler(async (req, res) => {
  const allowed = ["Recibido","En preparación","En camino","Entregado","Cancelado"];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ message: "Estado no válido." });
  if (req.user.role === "seller") {
    const [rows] = await req.app.locals.pool.execute("SELECT id FROM orders WHERE id=? AND seller_id=?", [req.params.id, req.user.id]);
    if (!rows.length) return res.status(403).json({ message: "No puedes modificar este pedido." });
  }
  await req.app.locals.pool.execute("UPDATE orders SET status=? WHERE id=?", [req.body.status, req.params.id]);
  res.json({ id: req.params.id, status: req.body.status });
}));

export default router;
