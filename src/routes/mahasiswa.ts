import express, { type Request, type Response } from "express";
import {
	getAllCourses, getClassSchedule, getExamSchedule,
	getGroupDetail, getProjects, getTakenCourses, joinGroup, takeCourse
} from "../services/mahasiswa";
import { protect } from "../middleware/protect"
import { requireStudent } from "../middleware/requireStudent";

const router = express.Router();

router.get("/courses", protect, requireStudent, async (req: Request, res: Response) => {
	const taken = (req.query.taken === "true");

	try {
		if (taken) {
			res.status(200).json(await getAllCourses());
		} else {
			res.status(200).json(await getTakenCourses(req.student!.npm));
		}
	} catch {
		res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/class-schedules", protect, requireStudent, async (req: Request, res: Response) => {
	try {
		const jadwal = await getClassSchedule(req.student!.npm);
		return res.status(200).json(jadwal);
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/exam-schedules", protect, requireStudent, async (req: Request, res: Response) => {
	try {
		return res.status(200).json(getExamSchedule(req.student!.npm));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
})

router.get("/projects", protect, requireStudent, async (req: Request, res: Response) => {
	try {
		const projects = await getProjects(req.student!.npm);
		return res.status(200).json(projects);
		// return res.status(200).json(getProjects(req.student!.npm));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});
router.get("/projects/:projectId", protect, requireStudent, async (req: Request, res: Response) => {
		const projectId=Number(req.params.projectId);
		if(!Number.isInteger(projectId)||projectId<=0){
			return res.status(400).json({message: "Invalid project"});
		}
		try{
			const detail = await getGroupDetail(req.student!.npm, projectId);
			return res.status(200).json(detail);

		}catch (error){
			return res.status(500).json({ message: "Internal server error" });
		}
})
router.post("/group/:groupId", protect, requireStudent, async (req: Request, res: Response) => {
	try {
		await joinGroup(req.student!.npm, Number(req.params.groupId));
		return res.sendStatus(201);
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.post("/course-taken", protect, requireStudent, async (req: Request, res: Response) => {
	try {
		const { classIds } = req.body;

		res.status(201).json(await takeCourse(req.student!.npm, classIds));
	} catch {
		res.status(500).json({ message: "Internal server error" })
	}
});


export default router;  
