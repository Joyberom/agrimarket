import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes.js";
import productRoutes from "./routes/product.routes.js";
import orderRoutes from "./routes/order.routes.js";
import userRoutes from "./routes/user.routes.js";
import newsletterRoutes from "./routes/newsletter.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import newsRoutes from "./routes/news.routes.js";
import { uploadRoot } from "./middlewares/upload.js";

export function createApp(pool) {
  const app = express();
  app.locals.pool = pool;
  const allowedOrigins = new Set(
    (process.env.FRONTEND_URL || "http://localhost:5173")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  );
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback(new Error("Origen no permitido por CORS"));
    }
  }));
  app.use(express.json({ limit: "1mb" }));
  app.use("/uploads", express.static(uploadRoot, { fallthrough: false, maxAge: "1d" }));

  app.get("/api", (req, res) => res.json({
    name: "AGRIMARKET API",
    status: "ok",
    health: "/api/health",
    frontend: "http://localhost:5173",
    endpoints: {
      auth: "/api/auth",
      products: "/api/products",
      orders: "/api/orders",
      users: "/api/users",
      categories: "/api/categories",
      news: "/api/news",
      newsletter: "/api/newsletter"
    }
  }));
  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", authRoutes);
  app.use("/api/products", productRoutes);
  app.use("/api/orders", orderRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/categories", categoryRoutes);
  app.use("/api/news", newsRoutes);
  app.use("/api/newsletter", newsletterRoutes);

  app.use((req, res) => res.status(404).json({ message: "Ruta no encontrada." }));
  app.use((error, req, res, next) => {
    console.error(error);
    const status = error.status || (error.code === "LIMIT_FILE_SIZE" ? 413 : 500);
    res.status(status).json({ message: error.expose || error.code === "LIMIT_FILE_SIZE"
      ? error.code === "LIMIT_FILE_SIZE" ? "La imagen no puede superar 5 MB." : error.message
      : "Error interno del servidor." });
  });
  return app;
}
