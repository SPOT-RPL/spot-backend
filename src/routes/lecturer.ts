import express, { type Request, type Response } from "express";
import { protect } from "../middleware/protect";
import {
	getLecturerStatistics,
	getLecturerClasses,
	getLecturerProjects,
	createLecturerReport,
	getLecturer,
	getAllLecturer,
	getLecturerPresentation,
} from "../services/lecturer";
import { getUserActivities } from "../services/user";
import {
	getExamSchedule,
	getLecturerExamSchedule,
	getLecturerTeachingSchedule,
	getWeeklyPresentations,
} from "../services/schedule";
import { requireRole } from "../middleware/requireRole";
import { createActivity } from "../services/activity";
import { deleteProject, getProject } from "../services/projects";
import { requireProjectAccess } from "../middleware/requireProjectAccess";

const router = express.Router();

// Get all lecturers
router.get(
	"/",
	protect,
	requireRole("lecturer"),
	async (_req: Request, res: Response) => {
		try {
			return res.status(200).json(await getAllLecturer());
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

//dashboard
router.get(
	"/dashboard",
	protect,
	requireRole("lecturer"),
	async (req: Request, res: Response) => {
		try {
			const [statistics, presentation, activities] = await Promise.all([
				getLecturerStatistics(req.lecturer!.nidn),
				getWeeklyPresentations(req.lecturer!.nidn),
				getUserActivities(req.UUID!),
			]);

			return res.status(200).json({
				nama_lengkap: req.user!.nama_lengkap,
				statistics,
				presentation,
				activities,
			});
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

//lihat semua aktivitas
router.get("/activities", protect, async (req: Request, res: Response) => {
	try {
		return res.status(200).json(await getUserActivities(req.UUID!));
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

//jadwal mengajar
router.get(
	"/teaching-schedule",
	protect,
	requireRole("lecturer"),
	async (req: Request, res: Response) => {
		try {
			return res
				.status(200)
				.json(await getLecturerTeachingSchedule(req.lecturer!.nidn));
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

//jadwal ujian
router.get(
	"/exam-schedule",
	protect,
	requireRole("lecturer"),
	async (req: Request, res: Response) => {
		try {
			return res
				.status(200)
				.json(await getLecturerExamSchedule(req.lecturer!.nidn));
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

router.post(
	"/exam-schedule",
	protect,
	requireRole("lecturer"),
	async (req: Request, res: Response) => {
		if (!req.body) {
			return res.status(400).json({ message: "Empty json body" });
		}

		try {
			const { examId, nidnPengganti, deskripsi } = req.body;
			const nidn = req.lecturer!.nidn;

			if (!examId || !nidnPengganti || !deskripsi) {
				return res.status(400).json({ message: "Missing required fields" });
			}

			const exam = await getExamSchedule(Number(examId));
			if (!exam || exam.nidnDosenPengawas !== nidn) {
				return res.status(404).json({ message: "Exam schedule not found" });
			}

			if (nidnPengganti === nidn) {
				return res
					.status(400)
					.json({ message: "Replacement must be another lecturer" });
			}

			const pengganti = await getLecturer({ nidn: nidnPengganti });
			if (!pengganti) {
				return res
					.status(404)
					.json({ message: "Replacement lecturer not found" });
			}

			const data = await createLecturerReport({
				nidn,
				examId: Number(examId),
				nidnPengganti,
				description : deskripsi,
			});

			await createActivity({
				userUUID: req.UUID!,
				type: "Request Supervisor Change",
				detail: `Requested Supervisor Change: \n-Exam ID: ${examId}\n-Replacement NIDN: ${nidnPengganti}`,
			});

			return res.status(201).json(data);
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

//dropdown mata kuliah di tambah tugas besar
router.get(
	"/courses",
	protect,
	requireRole("lecturer"),
	async (req: Request, res: Response) => {
		try {
			return res.status(200).json(await getLecturerClasses(req.lecturer!.nidn));
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

router.get(
	"/projects",
	protect,
	requireRole("lecturer"),
	async (req: Request, res: Response) => {
		try {
			return res
				.status(200)
				.json(await getLecturerProjects(req.lecturer!.nidn));
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

router.delete(
	"/:projectId",
	protect,
	requireRole("lecturer"),
	requireProjectAccess,
	async (req: Request, res: Response) => {
		try {
			const projectId = Number(req.params.projectId);
			const project = await getProject(projectId);

			if (!project) {
				return res.status(404).json({ message: "Project not found" });
			}

			const projectString = `${project.kelas.matakuliah.nama_mk} ${project.kelas.nama_kelas}`;

			await deleteProject(projectId);

			await createActivity({
				userUUID: req.UUID!,
				type: "Deleted Project",
				detail: `Deleted project for ${projectString}`,
			});

			return res.status(200).json({ message: "Project deleted" });
		}catch {
			return res.status(500).json({message : "Internal server error"});
		}
	}
)

router.get("/presentation-schedule", protect, requireRole("lecturer"), async(req : Request, res : Response) =>{
	try {
		const nidn = req.lecturer!.nidn;
		return res.status(200).json(await getLecturerPresentation(nidn));
	}catch {
		return res.status(500).json({message : "Internal server error"});
	}
});

//manajemen jadwal kuliah

export default router;
