import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";
import { getAdminSetupSecret, getJwtConfig, getOfficerConfig } from "./config/env.js";

const PORT = process.env.PORT || 5000;

if (!getJwtConfig().secret) {
    console.warn("[WARN] JWT_SECRET is not set. Authentication endpoints will return 503.");
}
if (!getOfficerConfig().passwordHash) {
    console.warn("[WARN] OFFICER_PASSWORD_HASH is not set. Officer login will return 503.");
}
if (!getAdminSetupSecret()) {
    console.warn("[WARN] ADMIN_SETUP_SECRET is not set. Initial admin setup endpoint is disabled.");
}

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
