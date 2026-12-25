import { Router } from "express";
import { verifyStudent } from "../controllers/studentController.js";
import { authenticate, requireOfficerOrAdmin } from "../middlewares/authMiddleware.js";
import { studentVerifyRateLimiter } from "../middlewares/rateLimitMiddleware.js";
import { validateVerifyStudentBody } from "../middlewares/validationMiddleware.js";

const router = Router();

router.use(authenticate, requireOfficerOrAdmin);

router.post("/verify", studentVerifyRateLimiter, validateVerifyStudentBody, verifyStudent);

export default router;
