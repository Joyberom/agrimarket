import { Router } from "express";
import { authenticate, authorize } from "../middlewares/auth.js";
import { asyncHandler } from "../utils/error.js";

const router = Router();
router.get("/", authenticate, authorize("admin"), asyncHandler(async (req, res) => {
  const [users] = await req.app.locals.pool.execute(
    "SELECT id,name,email,role,farm_name,created_at FROM users WHERE role<> 'admin' ORDER BY created_at DESC"
  );
  res.json({ users: users.map(user => ({ ...user, farmName: user.farm_name || "" })) });
}));
export default router;
