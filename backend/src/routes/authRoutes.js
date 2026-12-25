import { Router } from "express";
import { getMe, login, logout, setupAdmin } from "../controllers/authController.js";
import { authenticate } from "../middlewares/authMiddleware.js";
import { loginRateLimiter, setupRateLimiter } from "../middlewares/rateLimitMiddleware.js";

const router = Router();

router.post("/login", loginRateLimiter, login);
router.post("/setup-admin", setupRateLimiter, setupAdmin);

router.get("/me", authenticate, getMe);
router.post("/logout", authenticate, logout);

export default router;
