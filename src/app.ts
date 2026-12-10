import express, { type Express } from "express";
import health from "./routes/health";
import auth from "./routes/auth";
import student from "./routes/student";
import admin from "./routes/admin";
import projects from "./routes/projects";
import lecturer from "./routes/lecturer";
import me from "./routes/me";
import { errorHandler } from "./middleware/errorHandler";
import { notFoundHandler } from "./middleware/notFoundHandler";
import { logger } from "./middleware/logger";
import rooms from "./routes/rooms";

const app: Express = express();
app.use(express.json());

// Logging
app.use(logger);

// Routes
app.use("/api/health", health);
app.use("/api/auth", auth);
app.use("/api/student", student);
app.use("/api/admin", admin);
app.use("/api/projects", projects);
app.use("/api/lecturer", lecturer);
app.use("/api/rooms", rooms);
app.use("/api/me", me);

// Middleware
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
