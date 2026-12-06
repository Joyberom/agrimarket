import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const uploadRoot = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(backendRoot, "uploads");

export function imageUpload(folder) {
  const storage = multer.diskStorage({
    destination(req, file, callback) {
      const directory = path.join(uploadRoot, folder, req.user.id);
      fs.mkdir(directory, { recursive: true }, error => callback(error, directory));
    },
    filename(req, file, callback) {
      const extensions = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
      callback(null, `${crypto.randomUUID()}${extensions[file.mimetype]}`);
    }
  });
  return multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter(req, file, callback) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
        const error = Object.assign(new Error("La imagen debe ser JPG, PNG o WebP."), { status: 400, expose: true });
        return callback(error);
      }
      callback(null, true);
    }
  }).single("image");
}

export async function removeUploadedImage(imagePath) {
  if (!imagePath?.startsWith("/uploads/")) return;
  const absolutePath = path.resolve(uploadRoot, imagePath.slice("/uploads/".length));
  if (!absolutePath.startsWith(`${uploadRoot}${path.sep}`)) return;
  await fs.promises.rm(absolutePath, { force: true });
}
