// backend server,allow frontend,logs all HTTP requests,manage user login sessions,contains all your API routes,custom logging configuration
import express from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import session from "express-session";
import router from "./routes/index.js";
import { logger } from "./lib/logger.js";
const sessionSecret = process.env.SESSION_SECRET ?? "dev-smart-job-board-secret";
const app = express();
app.use(pinoHttp({
    logger,
    serializers: {
        req(req) {
            return {
                id: req.id,
                method: req.method,
                url: req.url?.split("?")[0],
            };
        },
        res(res) {
            return {
                statusCode: res.statusCode,
            };
        },
    },
}));
app.use(cors({
    origin: true,
    credentials: true,
}));
//api req
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
//login states 
app.use(session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    },
}));
app.use("/api", router);
export default app;
