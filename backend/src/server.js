import "dotenv/config";
import bcrypt from "bcryptjs";
import { readFile } from "node:fs/promises";
import { createDatabasePool } from "./config/database.js";
import { createApp } from "./app.js";

for (const name of ["DB_HOST", "DB_USER", "DB_NAME", "JWT_SECRET"]) {
  if (!process.env[name]) throw new Error(`Falta la variable de entorno ${name}.`);
}

const pool = createDatabasePool();
await pool.query("SELECT 1");
const migration = await readFile(new URL("../database/migrations/001_news_articles.sql", import.meta.url), "utf8");
await pool.query(migration);

async function initializeAdmin() {
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) return;
  const [rows] = await pool.execute("SELECT id FROM users WHERE email = ?", [process.env.ADMIN_EMAIL]);
  if (rows.length) return;
  const id = crypto.randomUUID();
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  await pool.execute(
    "INSERT INTO users (id,name,email,password_hash,role) VALUES (?, ?, ?, ?, 'admin')",
    [id, process.env.ADMIN_NAME || "Administrador AGRIMARKET", process.env.ADMIN_EMAIL, passwordHash]
  );
  console.log("Administrador inicial creado.");
}
await initializeAdmin();

const port = Number(process.env.PORT || 3000);
createApp(pool).listen(port, () => console.log(`AGRIMARKET API disponible en http://localhost:${port}/api`));
