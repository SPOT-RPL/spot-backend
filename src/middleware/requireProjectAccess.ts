import type { RequestHandler } from "express";
import { isStudentEnrolled } from "../services/student.ts";
import { isLecturerManages } from "../services/lecturer";

export const requireProjectAccess: RequestHandler = async (req, res, next) => {
	if (!req.params.projectId) {
		return res.status(400).json({ message: "Project Id is required" });
	}

	const projectId = Number(req.params.projectId);

	if (!Number.isInteger(projectId) || projectId < 0) {
		return res.status(400).json({ message: "Invalid project id" });
	}

	let hasAccess = false;

	try {
		switch (req.role) {
			case "student":
				hasAccess = await isStudentEnrolled(req.student!.npm, projectId);
				break;
			case "lecturer":
				hasAccess = await isLecturerManages(req.lecturer!.nidn, projectId);
				break;
			case "admin":
				hasAccess = true;
				break;
		}
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}

	if (!hasAccess) {
		return res.status(401).json({ message: "Not authorized" });
	}

	next();
}
