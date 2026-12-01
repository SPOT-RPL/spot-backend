import express, { type Request, type Response } from "express";
import { getProjectGroups, getProject } from "../services/project.ts";
import { protect } from "../middleware/protect.ts";
import { requireProjectAccess } from "../middleware/requireProjectAccess.ts";

const router = express.Router();

function isProjectIdValid(projectId: number) {
	return Number.isInteger(projectId) && projectId >= 0;
}

router.get("/:projectId", protect, requireProjectAccess, async (req: Request, res: Response) => {
	const projectId = Number(req.params.projectId);

	if (!isProjectIdValid(projectId)) {
		return res.status(400).json({ message: "Project id must be an integer greater than 0" });
	}

	try {
		res.status(200).json(await getProject(projectId));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/:projectId/groups", protect, requireProjectAccess, async (req: Request, res: Response) => {
	const projectId = Number(req.params.projectId);

	if (!Number.isInteger(projectId) || projectId < 0) {
		return res.status(400).json({ message: "Invalid project id" });
	}

	try {
		res.status(200).json(await getProjectGroups(projectId));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

export default router;
