import express, { type Request, type Response } from "express";
import {
	getStudentProjects,
	getStudentsActivities,
	getTakenCourses,
	takeCourse,
} from "../services/student";
import { protect } from "../middleware/protect";
import { requireRole } from "../middleware/requireRole";
import { getAllCourse } from "../services/course";
import {
	getStudentClassSchedule,
	getStudentExamSchedule,
	getStudentPresentationSchedule,
} from "../services/schedule";
import { joinProjectGroup } from "../services/projects";
import { createActivity } from "../services/activity";

const router = express.Router();
router.use(protect, requireRole("student"));

router.get("/courses", async (req: Request, res: Response) => {
	const taken = req.query.taken === "true";

	try {
		if (taken) {
			res.status(200).json(await getAllCourse());
		} else {
			res.status(200).json(await getTakenCourses(req.student!.npm));
		}
	} catch {
		res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/presentation-schedules", async (req: Request, res: Response) => {
	try {
		return res
			.status(200)
			.json(await getStudentPresentationSchedule(req.student!.npm));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/class-schedules", async (req: Request, res: Response) => {
	try {
		return res
			.status(200)
			.json(await getStudentClassSchedule(req.student!.npm));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/exam-schedules", async (req: Request, res: Response) => {
	try {
		return res.status(200).json(await getStudentExamSchedule(req.student!.npm));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/projects", async (req: Request, res: Response) => {
	try {
		return res.status(200).json(await getStudentProjects(req.student!.npm));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.post("/group/:groupId", async (req: Request, res: Response) => {
	try {
		await joinProjectGroup(req.student!.npm, Number(req.params.groupId));
		await createActivity({
			userUUID: req.UUID!,
			type: "Updated profile",
			detail: "Updated course taken",
		});
		return res.sendStatus(201);
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.post("/course-taken", async (req: Request, res: Response) => {
	try {
		const { classIds } = req.body;
		res.status(201).json(await takeCourse(req.student!.npm, classIds));
		await createActivity({
			userUUID: req.UUID!,
			type: "Updated profile",
			detail: "Updated course taken",
		});
	} catch {
		res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/activities", async (req, res) => {
	try {
		return res.status(200).json(await getStudentsActivities(req.UUID!));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

export default router;
