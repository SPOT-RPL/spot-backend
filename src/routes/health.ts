import express, { type Router, type Request, type Response } from "express";
import prisma from "../lib/prisma.ts";

const router: Router = express.Router();

type HealthStatus = "healthy" | "unhealthy";

interface HealthCheck {
	status: HealthStatus,
	latency_ms: number,
	error?: string
}

async function databaseCheck(): Promise<HealthCheck> {
	const start_ms = Date.now();

	try {
		await prisma.$queryRawUnsafe("SELECT 1");
		return {
			status: "healthy",
			latency_ms: Date.now() - start_ms
		}
	} catch (error) {
		return {
			status: "unhealthy",
			latency_ms: Date.now() - start_ms,
			error: error instanceof Error ? error.message : String(error)
		}
	}

}

router.get("/", async (_req: Request, res: Response) => {
	const databaseHealth = await databaseCheck();
	return res
		.status(databaseHealth.status === "healthy" ? 200 : 503)
		.json(databaseHealth);
})

export default router;
