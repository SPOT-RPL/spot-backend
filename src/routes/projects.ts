import express, { type Request, type Response } from "express";
import {
	getProjectGroups,
	getProject,
	createProject,
	updateProject,
	getProjectGroupDetail,
	setProjectGroupMembers,
	updateProjectStatus,
	getProjectWithGroup,
	getProjectStudents,
	joinProjectGroup,
} from "../services/projects.ts";
import { protect } from "../middleware/protect.ts";
import { requireProjectAccess } from "../middleware/requireProjectAccess.ts";
import { requireRole } from "../middleware/requireRole.ts";
import {
	deleteGroupSchedule,
	getGroupSchedule,
	saveGroupSchedule,
} from "../services/schedule.ts";
import { createActivity } from "../services/activity.ts";
import { getStudent } from "../services/student.ts";
import { getUser } from "../services/user.ts";
import {
	statusPendaftaran,
	statusTugasBesar,
} from "../../generated/prisma/enums.ts";
import { requireGroupAccess } from "../middleware/requireGroupAccess.ts";

const router = express.Router();

router.use(protect);

function isProjectIdValid(projectId: number) {
	return Number.isInteger(projectId) && projectId >= 0;
}

router.get(
	"/:projectId",
	requireProjectAccess,
	async (req: Request, res: Response) => {
		const projectId = Number(req.params.projectId);

		if (!isProjectIdValid(projectId)) {
			return res
				.status(400)
				.json({ message: "Project id must be an integer greater than 0" });
		}

		try {
			res.status(200).json(await getProject(projectId));
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

router.get(
	"/:projectId/students",
	requireProjectAccess,
	async (req: Request, res: Response) => {
		const projectId = Number(req.params.projectId);

		if (!Number.isInteger(projectId) || projectId < 0) {
			return res.status(400).json({ message: "Invalid project id" });
		}

		try {
			res.status(200).json(await getProjectStudents(projectId));
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

router.get(
	"/:projectId/groups",
	requireProjectAccess,
	async (req: Request, res: Response) => {
		const projectId = Number(req.params.projectId);

		if (!Number.isInteger(projectId) || projectId < 0) {
			return res.status(400).json({ message: "Invalid project id" });
		}

		try {
			res.status(200).json(await getProjectGroups(projectId));
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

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

// Add a student to a group
router.put(
	"/group/:groupId",
	protect,
	requireProjectAccess,
	async (req: Request, res: Response) => {
		if (!req.body) {
			return res.status(400).json({ message: "Empty json body" });
		}

		try {
			const { npm } = req.body;
			const groupId = Number(req.params.groupId);
			const student = await getStudent({ npm }, true);

			if (student === null) {
				return res.status(400).json({ message: "Student not found" });
			}

			await joinProjectGroup(npm, groupId);
			await createActivity({
				userUUID: req.UUID!,
				type: "Added Student to Group",
				detail: `${req.user?.nama_lengkap} added ${student.pengguna.nama_lengkap} to group ${groupId}`,
			});
			return res.sendStatus(200);
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

router.get(
	"/groups/:groupId/schedule",
	requireGroupAccess,
	async (req: Request, res: Response) => {
		try {
			const data = await getGroupSchedule(Number(req.params.groupId));

			if (!data) {
				return res.status(404).json({ message: "Group not found" });
			}

			return res.status(200).json(data);
		} catch (error) {
			console.log(error);
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

router.delete(
	"/groups/:groupId/schedule",
	requireRole("lecturer"),
	requireGroupAccess,
	async (req: Request, res: Response) => {
		try {
			const groupId = Number(req.params.groupId);

			const result = await deleteGroupSchedule(groupId);

			if (result) {
				createActivity({
					userUUID: req.UUID!,

					type: "Deleted Presentation Schedule",
					detail: `Deleted group ${groupId}'s presentation schedule`,
				});

				return res.sendStatus(200);
			}

			return res.status(400).json({ message: "Group not found" });
		} catch (error) {
			console.log(error);
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

router.put(
	"/groups/:groupId",
	requireRole("lecturer"),
	requireGroupAccess,
	async (req: Request, res: Response) => {
		try {
			const groupId = Number(req.params.groupId);
			const { npm } = req.body;

			if (!Array.isArray(npm)) {
				return res.status(400).json({ message: "Invalid members" });
			}

			const data = await setProjectGroupMembers(groupId, npm);

			if (!data) {
				return res.status(404).json({ message: "Group not found" });
			}

			const project = await getProject(data.id_tubes);
			const projectString = `${project?.kelas.matakuliah.nama_mk} ${project?.kelas.nama_kelas}`;

			Promise.all(npm.map((npm) => getStudent(npm))).then((students) => {
				Promise.all(
					students.map((student) => getUser({ UUID: student!.UUID })),
				).then((students) => {
					const studentsAsString = students.join(", ");
					createActivity({
						userUUID: req.UUID!,
						type: "Added Group Member",
						detail: `Added ${studentsAsString} to ${groupId} at ${projectString}`,
					});
				});
			});

			return res.status(200).json(data);
		} catch (error) {
			if (error instanceof Error && error.message === "Group is full") {
				return res.status(400).json({ message: error.message });
			}

			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

router.post(
	"/",
	requireRole("lecturer"),
	async (req: Request, res: Response) => {
		try {
			const {
				classId,
				description,
				startRegistrationTime,
				endRegistrationTime,
				groupAmount,
				maxGroupSize,
			} = req.body;

			if (
				!classId ||
				!description ||
				!startRegistrationTime ||
				!endRegistrationTime ||
				!groupAmount ||
				!maxGroupSize
			) {
				return res.status(400).json({ message: "Missing required fields" });
			}

			if (new Date(startRegistrationTime) > new Date(endRegistrationTime)) {
				return res.status(400).json({ message: "Invalid registration period" });
			}

			const data = await createProject({
				nidn: req.lecturer!.nidn,
				idKelas: Number(classId),
				deskripsi: description,
				pendaftaranMulai: startRegistrationTime,
				pendaftaranAkhir: endRegistrationTime,
				jumlahKelompok: Number(groupAmount),
				maksimalAnggota: Number(maxGroupSize),
			});

			if (!data) {
				return res.status(404).json({ message: "Class not found" });
			}

			const project = await getProject(data.id_tubes);
			const projectString = `${project?.kelas.matakuliah.nama_mk} ${project?.kelas.nama_kelas}`;

			createActivity({
				userUUID: req.UUID!,
				type: "Created Project",
				detail: `Created project for ${projectString}`,
			});

			return res.status(201).json(data);
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

router.post(
	"/:projectId/status",
	requireProjectAccess,
	async (req: Request, res: Response) => {
		const projectId = Number(req.params.projectId);
		const { newStatus } = req.body;

		if (!isProjectIdValid(projectId)) {
			return res
				.status(400)
				.json({ message: "Project id must be an integer greater than 0" });
		}

		try {
			const data = await updateProjectStatus(projectId, newStatus);

			const project = await getProject(projectId);
			const projectString = `${project?.kelas.matakuliah.nama_mk} ${project?.kelas.nama_kelas}`;

			createActivity({
				userUUID: req.UUID!,
				type: "Updated Project Details",
				detail: `Updated project status for ${projectString} to ${newStatus}`,
			});

			return res.status(200).json(data);
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

//kelola kelompok tugas besar - pengaturan pendaftaran
router.put(
	"/:projectId",
	requireRole("lecturer"),
	async (req: Request, res: Response) => {
		if (!req.body || Object.keys(req.body).length === 0) {
			return res.status(400).json({ message: "Empty body" });
		}

		try {
			const projectId = Number(req.params.projectId);
			const {
				description,
				start,
				end,
				groupAmount,
				maxGroupSize,
				registrationStatus,
			} = req.body;

			if (
				!description ||
				!start ||
				!end ||
				!groupAmount ||
				!groupAmount ||
				!registrationStatus
			) {
				return res.status(400).json({ message: "Missing required fields" });
			}

			if (!Object.values(statusPendaftaran).includes(registrationStatus)) {
				return res.status(400).json({
					message: `"${registrationStatus}" is not a valid value for the field "registrationStatus"`,
				});
			}

			if (new Date(start) > new Date(end)) {
				return res.status(400).json({ message: "Invalid registration period" });
			}

			const data = await updateProject({
				projectId: projectId,
				description,
				start,
				end,
				groupAmount: Number(groupAmount),
				maxGroupSize: Number(maxGroupSize),
				registrationStatus,
			});

			if (!data) {
				return res.status(404).json({ message: "Tugas besar not found" });
			}

			const project = await getProject(projectId);
			const projectString = `${project?.kelas.matakuliah.nama_mk} ${project?.kelas.nama_kelas}`;

			createActivity({
				userUUID: req.UUID!,
				type: "Updated Project Details",
				detail: `Updated project details for ${projectString}`,
			});

			return res.status(200).json(data);
		} catch (error) {
			if (
				error instanceof Error &&
				(error.message === "Capacity too small" ||
					error.message === "Not enough empty groups")
			) {
				return res.status(400).json({ message: error.message });
			}

			console.error(error);

			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

router.post(
	"/groups/:groupId/schedule",
	requireRole("lecturer"),
	async (req: Request, res: Response) => {
		try {
			const groupId = Number(req.params.groupId!);
			const { date, startTime, endTime, roomId } = req.body;

			if (!date || !startTime || !endTime || !roomId || startTime >= endTime) {
				return res.status(400).json({ message: "Invalid schedule data" });
			}

			const data = await saveGroupSchedule(
				req.lecturer!.nidn,
				groupId,
				date,
				startTime,
				endTime,
				Number(roomId),
			);

			if (!data) {
				return res.status(404).json({ message: "Group not found" });
			}

			if ("bentrok" in data) {
				return res
					.status(409)
					.json({ message: "Schedule conflict", konflik: data.konflik });
			}

			const project = await getProjectWithGroup(groupId);
			const projectString = `${project?.kelas.matakuliah.nama_mk} ${project?.kelas.nama_kelas}`;

			createActivity({
				userUUID: req.UUID!,
				type: "Scheduled Presentation",
				detail: `Scheduled presentation for group ${groupId} for project ${projectString}`,
			});

			return res.status(200).json(data);
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	},
);

export default router;
