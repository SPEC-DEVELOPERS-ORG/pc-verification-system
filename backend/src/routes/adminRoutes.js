import { Router } from "express";
import {
    createAdmin,
    deleteComputer,
    getOverview,
    listAdmins,
    listComputers,
    updateComputer
} from "../controllers/adminController.js";
import { authenticate, requireAdmin } from "../middlewares/authMiddleware.js";

const router = Router();

router.use(authenticate, requireAdmin);

router.get("/overview", getOverview);
router.get("/computers", listComputers);
router.put("/computers/:id", updateComputer);
router.delete("/computers/:id", deleteComputer);
router.get("/admins", listAdmins);
router.post("/admins", createAdmin);

export default router;
