import { Router } from "express";
import {
    getComputerById,
    getComputerStats,
    listComputersByStudent,
    lookupComputerBySerial,
    registerComputer
} from "../controllers/computerController.js";
import { authenticate, requireOfficerOrAdmin } from "../middlewares/authMiddleware.js";
import {
    officerLookupRateLimiter,
    registerComputerRateLimiter
} from "../middlewares/rateLimitMiddleware.js";
import {
    validateComputerIdParam,
    validateListComputersQuery,
    validateLookupQuery,
    validateRegisterComputerBody
} from "../middlewares/validationMiddleware.js";

const router = Router();

router.use(authenticate, requireOfficerOrAdmin);

router.get("/lookup", officerLookupRateLimiter, validateLookupQuery, lookupComputerBySerial);
router.get("/stats", officerLookupRateLimiter, getComputerStats);
router.get("/", officerLookupRateLimiter, validateListComputersQuery, listComputersByStudent);
router.get("/:id", officerLookupRateLimiter, validateComputerIdParam, getComputerById);
router.post("/", registerComputerRateLimiter, validateRegisterComputerBody, registerComputer);

export default router;
