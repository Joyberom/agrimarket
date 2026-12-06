import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { createDatabasePool } from "../config/database.js";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const workspaceRoot = path.resolve(backendRoot, "..");
const pool = createDatabasePool();
const producers = [
  { farm: "Finca El Arrayán", name: "Productor El Arrayán", email: "arrayan@agrimarket.co" },
  { farm: "Cultivos La Pradera", name: "Productor La Pradera", email: "pradera@agrimarket.co" },
  { farm: "Huerta San Isidro", name: "Productor San Isidro", email: "sanisidro@agrimarket.co" },
  { farm: "Finca El Recuerdo", name: "Productor El Recuerdo", email: "recuerdo@agrimarket.co" }
];
const initialProducts = [
  { name: "Papa sabanera", category: "Verduras", price: 4800, unit: "bolsa 1 kg", farmer: "Finca El Arrayán", image: "assets/images/products/Papa_Sabanera.jpeg", tag: "De temporada", inventory: 38 },
  { name: "Fresas de la Sabana", category: "Frutas", price: 7200, unit: "caja 500 g", farmer: "Cultivos La Pradera", image: "assets/images/products/product-img-2.jpg", tag: "Cosecha fresca", inventory: 24 },
  { name: "Lechuga crespa", category: "Verduras", price: 3500, unit: "unidad", farmer: "Huerta San Isidro", image: "assets/images/products/product-img-3.jpg", tag: "Cultivo limpio", inventory: 30 },
  { name: "Tomate chonto", category: "Verduras", price: 5200, unit: "bolsa 1 kg", farmer: "Finca El Recuerdo", image: "assets/images/products/product-img-5.jpg", tag: "De temporada", inventory: 42 },
  { name: "Repollo", category: "Verduras", price: 4200, unit: "unidad", farmer: "Huerta San Isidro", image: "assets/images/products/product-img-6.jpg", tag: "Cosecha fresca", inventory: 32 },
  { name: "Zanahoria fresca", category: "Verduras", price: 3900, unit: "bolsa 1 kg", farmer: "Huerta San Isidro", image: "assets/images/products/product-img-7.jpg", tag: "Cosecha fresca", inventory: 29 },
  { name: "Mora de Castilla", category: "Frutas", price: 6800, unit: "caja 500 g", farmer: "Cultivos La Pradera", image: "assets/images/products/product-img-8.jpg", tag: "De temporada", inventory: 20 },
  { name: "Cebolla larga", category: "Verduras", price: 2800, unit: "manojo", farmer: "Huerta San Isidro", image: "assets/images/products/product-img-9.jpg", tag: "De origen local", inventory: 25 }
];

try {
  const migration = await fs.readFile(path.join(backendRoot, "database/migrations/001_news_articles.sql"), "utf8");
  await pool.query(migration);
  await pool.execute("INSERT IGNORE INTO categories (name) VALUES ('Frutas'), ('Verduras')");

  const adminEmail = String(process.env.ADMIN_EMAIL || "").toLowerCase();
  const [admins] = await pool.execute("SELECT id FROM users WHERE email=? AND role='admin'", [adminEmail]);
  if (!admins.length) throw new Error("Configura ADMIN_EMAIL y crea el administrador antes de provisionar noticias.");

  const credentials = [];
  const seededProducts = [];
  for (const product of initialProducts) {
    const [existing] = await pool.execute("SELECT id FROM products WHERE name=? AND farmer=? LIMIT 1", [product.name, product.farmer]);
    if (existing.length) continue;
    const [category] = await pool.execute("SELECT id FROM categories WHERE name=?", [product.category]);
    await pool.execute(
      `INSERT INTO products
        (id,name,category_id,price,unit,farmer,image,tag,inventory)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [crypto.randomUUID(),product.name,category[0].id,product.price,product.unit,product.farmer,product.image,product.tag,product.inventory]
    );
  }
  for (const producer of producers) {
    let [users] = await pool.execute("SELECT id FROM users WHERE email=?", [producer.email]);
    let producerId;
    if (users.length) {
      producerId = users[0].id;
    } else {
      producerId = crypto.randomUUID();
      const password = crypto.randomBytes(18).toString("base64url");
      const passwordHash = await bcrypt.hash(password, 12);
      await pool.execute(
        "INSERT INTO users (id,name,email,password_hash,role,farm_name) VALUES (?,?,?,?,'seller',?)",
        [producerId, producer.name, producer.email, passwordHash, producer.farm]
      );
      credentials.push({ email: producer.email, password });
    }

    const [products] = await pool.execute("SELECT id,name,image,inventory,farmer FROM products WHERE farmer=?", [producer.farm]);
    for (const product of products) {
      let image = product.image || "";
      if (image && !image.startsWith("/uploads/")) {
        const source = path.resolve(workspaceRoot, "frontend", "public", image.replace(/^\/+/, ""));
        try {
          await fs.access(source);
          const extension = path.extname(source).toLowerCase();
          const filename = `${product.id}${extension}`;
          const directory = path.join(backendRoot, "uploads", "products", producerId);
          await fs.mkdir(directory, { recursive: true });
          await fs.copyFile(source, path.join(directory, filename));
          image = `/uploads/products/${producerId}/${filename}`;
        } catch {
          console.warn(`No se encontró la imagen para el producto ${product.name}; se conserva la referencia existente.`);
        }
      }
      await pool.execute("UPDATE products SET owner_id=?,image=? WHERE id=?", [producerId, image || null, product.id]);
      seededProducts.push({ ...product, image, producerId });
    }
  }

  const articles = [
    { farm: "Finca El Arrayán", title: "Papa sabanera: cosecha local disponible", summary: "La papa de El Arrayán llega fresca desde la finca familiar.", content: "Conoce la cosecha de papa sabanera de Finca El Arrayán. Compra directamente a sus productores y apoya el trabajo agrícola local." },
    { farm: "Cultivos La Pradera", title: "Fresas y mora de la Sabana", summary: "Pequeños frutos de temporada, cosechados con cuidado.", content: "Fresas y moras de Cultivos La Pradera, cosechadas para conservar su sabor y frescura. Disponibles mientras haya inventario." },
    { farm: "Huerta San Isidro", title: "Verduras frescas de Huerta San Isidro", summary: "Una cosecha cercana para tus comidas de todos los días.", content: "Lechugas, zanahorias y otros productos de la huerta se preparan bajo pedido y se muestran según la disponibilidad real." },
    { farm: "Finca El Recuerdo", title: "Tomate chonto directo de la finca", summary: "Tomates locales seleccionados en su punto.", content: "Conoce el tomate chonto de Finca El Recuerdo, cultivado en la región y disponible hasta agotar existencias." }
  ];
  for (const article of articles) {
    const candidate = seededProducts.find(product => product.farmer === article.farm);
    if (!candidate) continue;
    const [existing] = await pool.execute("SELECT id FROM news_articles WHERE product_id=? LIMIT 1", [candidate.id]);
    if (existing.length) continue;
    await pool.execute(
      `INSERT INTO news_articles
        (id,title,summary,content,image,product_id,starts_at,publish_until,hide_when_out_of_stock,active,author_id)
       VALUES (?,?,?,?,?,?,NOW(),NULL,TRUE,TRUE,?)`,
      [crypto.randomUUID(), article.title, article.summary, article.content, candidate.image || null, candidate.id, admins[0].id]
    );
  }

  console.log(`Productores preparados: ${producers.length}; productos asociados: ${seededProducts.length}; noticias publicadas: ${articles.length}.`);
  if (credentials.length) {
    console.log("Contraseñas iniciales de productor (se muestran solo en esta ejecución):");
    credentials.forEach(({ email, password }) => console.log(`${email} | ${password}`));
  } else {
    console.log("Las cuentas de productor ya existían; no se modificaron sus contraseñas.");
  }
} finally {
  await pool.end();
}
