import express, { type Request, type Response } from "express";
import { getProjectGroups, getProject, createProject, updateProject, getProjectGroupDetail, setProjectGroupMembers } from "../services/project.ts";
import { protect } from "../middleware/protect.ts";
import { requireProjectAccess } from "../middleware/requireProjectAccess.ts";
import { requireRole } from "../middleware/requireRole.ts";
import { checkScheduleConflict, saveGroupSchedule } from "../services/schedule.ts";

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

router.get("/groups/:groupId", protect, async (req: Request, res: Response) => {
	try {
		const data = await getProjectGroupDetail(Number(req.params.groupId));

		if (!data) {
			return res.status(404).json({ message: "Group not found" });
		}

		return res.status(200).json(data);
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/groups/:groupId/schedule", protect, requireRole("lecturer"), async (req: Request, res: Response) => {
	try {
		const { tanggal, jamMulai, jamSelesai } = req.query;

		if (typeof tanggal !== "string" ||
			typeof jamMulai !== "string" ||
			typeof jamSelesai !== "string" ||
			jamMulai >= jamSelesai) {
			return res.status(400).json({ message: "Invalid schedule data" });
		}

		const data = await checkScheduleConflict(req.lecturer!.nidn, Number(req.params.groupId), tanggal, jamMulai, jamSelesai);

		if (!data) {
			return res.status(404).json({ message: "Group not found" });
		}

		return res.status(200).json(data);
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.put("/groups/:groupId", protect, requireRole("lecturer"), async (req: Request, res: Response) => {
	try {
		const { npmAnggota } = req.body;

		if (!Array.isArray(npmAnggota)) {
			return res.status(400).json({ message: "Invalid members" });
		}

		const data = await setProjectGroupMembers(Number(req.params.groupId), npmAnggota);

		if (!data) {
			return res.status(404).json({ message: "Group not found" });
		}

		return res.status(200).json(data);
	} catch (error) {
		if (error instanceof Error && error.message === "Group is full") {
			return res.status(400).json({ message: error.message });
		}

		return res.status(500).json({ message: "Internal server error" });
	}
});

router.post("/", protect, requireRole("lecturer"), async (req: Request, res: Response) => {
	try {
		const { idKelas, deskripsi, pendaftaranMulai, pendaftaranAkhir, jumlahKelompok, maksimalAnggota } = req.body;

		if (!idKelas || !deskripsi || !pendaftaranMulai || !pendaftaranAkhir || !jumlahKelompok || !maksimalAnggota) {
			return res.status(400).json({ message: "Missing required fields" });
		}

		if (new Date(pendaftaranMulai) > new Date(pendaftaranAkhir)) {
			return res.status(400).json({ message: "Invalid registration period" });
		}

		const data = await createProject({
			nidn: req.lecturer!.nidn,
			idKelas: Number(idKelas),
			deskripsi,
			pendaftaranMulai,
			pendaftaranAkhir,
			jumlahKelompok: Number(jumlahKelompok),
			maksimalAnggota: Number(maksimalAnggota)
		});

		if (!data) {
			return res.status(404).json({ message: "Class not found" });
		}

		return res.status(201).json(data);
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

//kelola kelompok tugas besar - pengaturan pendaftaran
router.put("/:projectId", protect, requireRole("lecturer"), async (req: Request, res: Response) => {
	try {
		const { start, end, groupAmount, maxGroupSize, groupStatus } = req.body;

		if (!start || !end || !groupAmount || !groupAmount || typeof groupStatus !== "boolean") {
			return res.status(400).json({ message: "Missing fields" });
		}

		if (new Date(start) > new Date(end)) {
			return res.status(400).json({ message: "Invalid registration period" });
		}

		const data = await updateProject({
			projectId: Number(req.params.projectId),
			start,
			end,
			groupAmount: Number(groupAmount),
			maxGroupSize: Number(maxGroupSize),
			groupStatus
		});

		if (!data) {
			return res.status(404).json({ message: "Tugas besar not found" });
		}

		return res.status(200).json(data);
	} catch (error) {
		if (error instanceof Error &&
			(error.message === "Capacity too small" || error.message === "Not enough empty groups")) {
			return res.status(400).json({ message: error.message });
		}

		return res.status(500).json({ message: "Internal server error" });
	}
});

router.post("/groups/:groupId/schedule", protect, requireRole("lecturer"), async (req: Request, res: Response) => {
	try {
		const { date, startTime, endTime, roomId } = req.body;

		if (!date || !startTime || !endTime || !roomId || startTime >= endTime) {
			return res.status(400).json({ message: "Invalid schedule data" });
		}

		const data = await saveGroupSchedule(req.lecturer!.nidn, Number(req.params.groupId), date, startTime, endTime, Number(roomId));

		if (!data) {
			return res.status(404).json({ message: "Group not found" });
		}

		if ("bentrok" in data) {
			return res.status(409).json({ message: "Schedule conflict", konflik: data.konflik });
		}

		return res.status(200).json(data);
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

export default router;
