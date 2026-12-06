import mysql from "mysql2/promise";

export function createDatabasePool() {
  const host = process.env.DB_HOST?.trim();
  if (!host) throw new Error("Falta la variable de entorno DB_HOST.");
  if (/[:/\\\s]/.test(host)) {
    throw new Error("DB_HOST debe contener solo el nombre de host, sin protocolo, ruta ni puerto.");
  }

  const sslEnabled = ["1", "true", "yes"].includes((process.env.DB_SSL || "").trim().toLowerCase());
  return mysql.createPool({
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ...(sslEnabled ? { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } } : {}),
    waitForConnections: true,
    connectionLimit: 10,
    namedPlaceholders: true
  });
}
