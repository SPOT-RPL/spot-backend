import express, { type Request, type Response } from "express";
import { protect } from "../middleware/protect";
import { requireRole } from "../middleware/requireRole";
import { getRooms } from "../services/rooms";

const router = express.Router();

router.get(
	"/",
	protect,
	requireRole("lecturer"),
	async (_req: Request, res: Response) => {
		try {
			return res.status(200).json(await getRooms());
		} catch (error) {
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

export default router;
