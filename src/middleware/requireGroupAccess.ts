import type { RequestHandler } from "express";
import { isStudentEnrolled } from "../services/student";
import { isLecturerManages } from "../services/lecturer";
import { getProjectFromGroup } from "../services/projects";

export const requireGroupAccess: RequestHandler = async (req, res, next) => {
	if (!req.params.groupId) {
		return res.status(400).json({ message: "Group Id is required" });
	}

	const groupId = Number(req.params.groupId);

	if (!Number.isInteger(groupId) || groupId < 0) {
		return res.status(400).json({ message: "Invalid group id" });
	}

	let hasAccess = false;

	const associatedProject = await getProjectFromGroup(groupId);

	if (!associatedProject) {
		return res
			.status(400)
			.json({ message: "Group isn't found to be with any projects" });
	}

	try {
		switch (req.role) {
			case "student":
				hasAccess = await isStudentEnrolled(
					req.student!.npm,
					associatedProject.id_tubes,
				);
				break;
			case "lecturer":
				hasAccess = await isLecturerManages(
					req.lecturer!.nidn,
					associatedProject.id_tubes,
				);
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
};
