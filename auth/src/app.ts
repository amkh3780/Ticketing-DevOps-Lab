import express from "express";
import "express-async-errors";
import { json } from "body-parser";
import cookieSession from "cookie-session";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import pino from "pino";
import { privateHttpLogger } from "./observability/private-http-logger";
import { telemetry } from './observability/runtime';
import { healthRouter } from './health';

import { currentUserRouter } from "./routes/current-user";
import { signinRouter } from "./routes/signin";
import { signoutRouter } from "./routes/signout";
import { signupRouter } from "./routes/signup";
import { errorHandler, NotFoundError } from "@srayen-tickets/common";

const app = express();
if (telemetry) app.use(telemetry.middleware);
// Trust forwarding headers only when an operator explicitly configures one hop.
// Direct local lab traffic must not spoof client IPs to bypass rate limiting.
if (process.env.TRUST_PROXY_HOPS && process.env.TRUST_PROXY_HOPS !== '1') {
  throw new Error('TRUST_PROXY_HOPS must be unset or 1');
}
app.set('trust proxy', process.env.TRUST_PROXY_HOPS === '1' ? 1 : false);

const logger = pino({
  level: process.env.LOG_LEVEL || "info",
});

const corsOrigins =
  process.env.CORS_ORIGIN?.split(",").map((o) => o.trim()).filter(Boolean) || true;

app.use(privateHttpLogger(logger));
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin: corsOrigins,
    credentials: true,
  })
);
app.use(healthRouter);
app.use(json({ limit: "1mb" }));
app.use(
  rateLimit({
    windowMs: 60_000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
  })
);
app.use(
  cookieSession({
    signed: false, //disable encryption: (To be understood between diff languages!) / (JWT is already encrypted)
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? 'none' : 'lax', //True in PROD (only used with https)  //False in TEST (To work without https)
    //RQ: NODE_ENV variable are : development | production | test
  })
);

app.use(currentUserRouter);
app.use(signinRouter);
app.use(signoutRouter);
app.use(signupRouter);

app.all("*", async (req, res) => {
  throw new NotFoundError();
});

app.use(errorHandler);

export { app };
