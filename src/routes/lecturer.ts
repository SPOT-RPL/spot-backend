import express, { type Request, type Response } from "express";
import { protect } from "../middleware/protect";
import { getLecturerStatistics, getLecturerClasses, getAllLecturer } from "../services/lecturer";
import { getUserActivities } from "../services/user";
import { getLecturerExamSchedule, getLecturerTeachingSchedule, getWeeklyPresentations } from "../services/schedule";
import { requireRole } from "../middleware/requireRole";

const router = express.Router();

//dashboard
router.get("/dashboard", protect, requireRole("lecturer"), async (req: Request, res: Response) => {
	try {
		const [statistics, presentation, activities] = await Promise.all([
			getLecturerStatistics(req.lecturer!.nidn),
			getWeeklyPresentations(req.lecturer!.nidn),
			getUserActivities(req.UUID!)
		]);

		return res.status(200).json({
			nama_lengkap: req.user!.nama_lengkap,
			statistics,
			presentation,
			activities
		});
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

//lihat semua aktivitas
router.get("/activities", protect, async (req: Request, res: Response) => {
	try {
		return res.status(200).json(await getUserActivities(req.UUID!));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

//jadwal mengajar
router.get("/teaching-schedule", protect, requireRole("lecturer"), async (req: Request, res: Response) => {
	try {
		return res.status(200).json(await getLecturerTeachingSchedule(req.lecturer!.nidn));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

//jadwal ujian
router.get("/exam-schedule", protect, requireRole("lecturer"), async (req: Request, res: Response) => {
	try {
		const nidn = req.lecturer!.nidn;
		const [examSchedule, replacementLecturer] = await Promise.all([getLecturerExamSchedule(nidn), getAllLecturer()]);
		return res.status(200).json({examSchedule, replacementLecturer});
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

//dropdown mata kuliah di tambah tugas besar
router.get("/courses", protect, requireRole("lecturer"), async (req: Request, res: Response) => {
	try {
		return res.status(200).json(await getLecturerClasses(req.lecturer!.nidn));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

export default router;
