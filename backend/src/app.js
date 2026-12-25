import express from "express";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { getCorsOrigins, isProduction } from "./config/env.js";
import openApiSpec from "./docs/openapi.js";
import authRoutes from "./routes/authRoutes.js";
import computerRoutes from "./routes/computerRoutes.js";
import studentRoutes from "./routes/studentRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorMiddleware.js";

const app = express();

app.use(helmet());

const buildCorsOptions = () => {
    const allowedOrigins = getCorsOrigins();

    if (allowedOrigins.length > 0) {
        return {
            origin: (origin, callback) => {
                if (!origin || allowedOrigins.includes(origin)) {
                    return callback(null, true);
                }
                return callback(null, false);
            },
            credentials: true,
            allowedHeaders: ["Content-Type", "Authorization", "X-Setup-Secret"]
        };
    }

    return {
        origin: isProduction() ? false : true,
        credentials: true,
        allowedHeaders: ["Content-Type", "Authorization", "X-Setup-Secret"]
    };
};

app.use(cors(buildCorsOptions()));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Backend is running successfully"
    });
});

app.use("/api/computers", computerRoutes);
app.use("/api/students", studentRoutes);

app.get("/api/docs.json", (req, res) => {
    res.status(200).json(openApiSpec);
});

app.use(
    "/api/docs",
    helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'", "'unsafe-inline'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                imgSrc: ["'self'", "data:"]
            }
        }
    }),
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec, {
        customSiteTitle: "PC Verification System — Auth API Docs"
    })
);

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
