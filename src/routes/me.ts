import express, { type Request, type Response } from "express";
import { protect } from "../middleware/protect";

const router = express.Router();

router.get("/", protect, async (req: Request, res: Response) => {
	let roleObj;

	switch (req.role) {
		case "student":
			roleObj = { npm: req.student!.npm };
			break;
		case "lecturer":
			roleObj = { nidn: req.lecturer!.nidn };
			break;
		case "admin":
			roleObj = { adminId: req.admin!.id_admin };
			break;
		default:
			return res.status(400).json({ message: "Invalid role" });
	}

	return res.status(200).json({
		email: req.user?.email,
		fullName: req.user?.nama_lengkap,
		status: req.user?.status,
		role: req.role,
		...roleObj
	});
})

export default router;
