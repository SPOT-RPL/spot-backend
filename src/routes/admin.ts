import express, { type Request, type Response } from "express";
import multer from "multer";
import XLSX from "xlsx";
import { protect } from "../middleware/protect";
import { requireRole } from "../middleware/requireRole";
import { getAdminStatistics, getLatestActivity } from "../services/admin";
import {
	createStudent,
	getAllStudent,
	getStudent,
	studentDetail,
	updateStudent,
} from "../services/student";
import {
	createLecturer,
	getAllLecturer,
	getLecturer,
	lecturerDetail,
	updateLecturer,
} from "../services/lecturer";
import {
	courseDetail,
	createCourse,
	getAllCourse,
	updateCourse,
} from "../services/course";
import { getPresentationSchedule } from "../services/schedule";
import { getAllUserActivity } from "../services/user";
import { Hari } from "../../generated/prisma/enums";
import { createActivity } from "../services/activity";

const router = express.Router();

router.use(protect, requireRole("admin"));

const upload = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: 10 * 1024 * 1024 },
	fileFilter: (_req, file, cb) => {
		const allowedExtensions = /\.(csv|xlsx|xls)$/i;

		if (allowedExtensions.test(file.originalname)) {
			cb(null, true);
		} else {
			cb(new Error("Only CSV and Excel files are allowed"));
		}
	},
});

//halaman dashboard
// Obtain overall statistics
router.get("/statistics", async (_req: Request, res: Response) => {
	try {
		res.status(200).json(await getAdminStatistics());
	} catch {
		res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/latest-activity", async (_req: Request, res: Response) => {
	try {
		res.status(200).json(await getLatestActivity());
	} catch {
		res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/presentation-schedule", async (_req: Request, res: Response) => {
	try {
		res.status(200).json(await getPresentationSchedule());
	} catch {
		res.status(500).json({ message: "Internal server error" });
	}
});

//halaman manajemen mahasiswa
router.get("/student", async (_req: Request, res: Response) => {
	try {
		res.status(200).json(await getAllStudent());
	} catch {
		res.status(500).json({ message: "Internal server error" });
	}
});

router.post("/student", async (req: Request, res: Response) => {
	try {
		const { npm, email, fullName } = req.body;

		if (!npm || !email || !fullName) {
			return res.status(400).json({ message: "Missing required fields" });
		}

		if (await getStudent({ npm, email })) {
			return res.status(409).json({ message: "Email or NPM already exist" });
		}

		const data = await createStudent({ npm, email, fullName });

		await createActivity({
			userUUID: req.UUID!,
			type: "Created Student Account",
			detail: `Created Student Account:\n- NPM: ${npm}\n- Email: ${email}\n- Full Name: ${fullName}`,
		});

		return res.status(201).json(data);
	} catch (error) {
		return res.status(500).json({ message: "Internal server error" });
	}
});

function createFileUploadEndpoint<Row>(
	createFunction: (data: Row) => Promise<unknown>,
	logType: string,
	successMessage: string,
) {
	return async (req: Request, res: Response) => {
		try {
			if (!req.file) {
				return res.status(400).json({ message: "No file provided" });
			}

			const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
			const sheetName = workbook.SheetNames[0]!;
			const worksheet = workbook.Sheets[sheetName]!;

			const rows = XLSX.utils.sheet_to_json<Row>(worksheet, {
				defval: null,
				raw: false,
			});

			if (rows.length === 0) {
				return res.status(400).json({ message: "Uploaded empty file" });
			}

			await Promise.all(rows.map((d) => createFunction(d)));

			await createActivity({
				userUUID: req.UUID!,
				type: logType,
				detail: `Created ${rows.length} new data`,
			});

			return res.status(200).json({
				message: successMessage,
				rowsCreated: rows.length,
			});
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	};
}

router.post(
	"/student/import-file",
	upload.single("file"),
	createFileUploadEndpoint(
		createStudent,
		"Created Student Account",
		"Imported student accounts",
	),
);

router.get("/student/:npm", async (req: Request, res: Response) => {
	try {
		const npm = req.params.npm as string;
		const mahasiswa = await studentDetail(npm);

		if (!mahasiswa) {
			return res.status(404).json({
				message: "Student not found",
			});
		}

		return res.status(200).json(mahasiswa);
	} catch {
		return res.status(500).json({
			message: "Internal server error",
		});
	}
});

router.put("/student/:npm", async (req: Request, res: Response) => {
	try {
		const oldNpm = req.params.npm as string;
		const { fullName, npm, email, status, idKelasDihapus } = req.body;

		if (!fullName || !npm || !email || !status) {
			return res.status(400).json({
				message: "Missing required fields",
			});
		}

		const student = await studentDetail(oldNpm);

		if (!student) {
			return res.status(404).json({
				message: "Student not found",
			});
		}

		const data = await updateStudent(
			fullName,
			npm,
			oldNpm,
			email,
			status,
			idKelasDihapus ?? [],
		);

		await createActivity({
			userUUID: req.UUID!,
			type: "Updated Student Data",
			detail: `Updated student data to \n- NPM: ${student.npm}\n- Email: ${student.pengguna.email}\n- Full Name: ${student.pengguna.nama_lengkap}`,
		});

		return res.status(200).json(data);
	} catch {
		return res.status(500).json({
			message: "Internal server error",
		});
	}
});

//halaman manajemen dosen
router.get("/lecturer", async (_req: Request, res: Response) => {
	try {
		return res.status(200).json(await getAllLecturer());
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.post("/lecturer", async (req: Request, res: Response) => {
	try {
		const { nidn, email, fullName } = req.body;

		if (!fullName || !nidn || !email) {
			return res.status(400).json({ message: "All fields is required" });
		}

		if (await getLecturer({ nidn })) {
			return res.status(409).json({ message: "Email or NIDN already exists" });
		}

		const data = await createLecturer({ nidn, email, fullName });
		await createActivity({
			userUUID: req.UUID!,
			type: "Created Lecturer Account",
			detail: `Created Lecturer Account:\n- NIDN: ${nidn}\n- Email: ${email}\n- Full Name: ${fullName}`,
		});

		return res.status(200).json(data);
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/lecturer/:nidn", async (req: Request, res: Response) => {
	try {
		const nidn = req.params.nidn as string;
		const dosen = await lecturerDetail(nidn);

		if (!dosen) {
			return res.status(404).json({ message: "Lecturer not found" });
		}

		return res.status(200).json(dosen);
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.put("/lecturer/:nidn", async (req: Request, res: Response) => {
	try {
		const oldNidn = req.params.nidn as string;

		const { fullName, nidn, email, status } = req.body;

		if (!fullName || !nidn || !email || !status) {
			return res.status(400).json({ message: "All fields are required" });
		}

		const dosen = await lecturerDetail(oldNidn);

		if (!dosen) {
			return res.status(404).json({ message: "Lecturer not found" });
		}

		const data = await updateLecturer(fullName, nidn, oldNidn, email, status);

		await createActivity({
			userUUID: req.UUID!,
			type: "Updated Lecturer Data",
			detail: `Updated lecturer data to \n- NIDN: ${dosen.nidn}\n- Email: ${dosen.pengguna.email}\n- Full Name: ${dosen.pengguna.nama_lengkap}`,
		});

		return res.status(200).json(data);
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.post(
	"/lecturer/import-file",
	upload.single("file"),
	createFileUploadEndpoint(
		createLecturer,
		"Created Lecturer Account",
		"Imported lecturer accounts",
	),
);

// Course management

router.get("/courses", async (_req: Request, res: Response) => {
	try {
		return res.status(200).json(await getAllCourse());
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.post("/courses", async (req: Request, res: Response) => {
	try {
		const { code, name, className, nidn, roomId, day, startTime, endTime } =
			req.body;
		const jadwalKuliah = day.map((namaHari: string, index: number) => ({
			hari: namaHari,
			jam_mulai: startTime[index],
			jam_akhir: endTime[index],
			id_ruangan: roomId,
		}));

		if (!code || !name || !className || !nidn) {
			return res.status(400).json({ message: "Missing required fields" });
		}

		if (await courseDetail(code)) {
			return res.status(409).json({ message: "Course already exists" });
		}

		if (!(await getLecturer({ nidn }))) {
			return res.status(404).json({ message: "Lecturer not found" });
		}

		const data = await createCourse({
			kode_mk: code,
			nama_mk: name,
			nama_kelas: className,
			nidn,
			jadwalKuliah,
		});

		await createActivity({
			userUUID: req.UUID!,
			type: "Created Course",
			detail: `Code: ${code}\nName: ${name}`,
		});

		return res.status(201).json(data);
	} catch (error) {
		console.error(error);
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.put("/courses", async (req: Request, res: Response) => {
	const { kode_mk, id_kelas, nama_mk, nama_kelas, nidn, jadwalKuliah } =
		req.body ?? {};
	const hariValid = Object.values(Hari);
	const jamValid = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

	if (
		![kode_mk, nama_mk, nama_kelas, nidn].every(
			(value) => typeof value === "string" && value.trim(),
		) ||
		!Number.isSafeInteger(id_kelas) ||
		id_kelas <= 0 ||
		!Array.isArray(jadwalKuliah) ||
		jadwalKuliah.length === 0 ||
		jadwalKuliah.some(
			(sesi) =>
				!sesi ||
				!hariValid.includes(sesi.hari) ||
				typeof sesi.jam_mulai !== "string" ||
				!jamValid.test(sesi.jam_mulai) ||
				typeof sesi.jam_akhir !== "string" ||
				!jamValid.test(sesi.jam_akhir) ||
				sesi.jam_mulai >= sesi.jam_akhir ||
				!Number.isSafeInteger(sesi.id_ruangan) ||
				sesi.id_ruangan <= 0,
		)
	) {
		return res
			.status(400)
			.json({ message: "Data kelas atau jadwal tidak valid" });
	}

	try {
		if (!(await getLecturer({ nidn }))) {
			return res.status(404).json({ message: "Dosen tidak ditemukan" });
		}

		const result = await updateCourse({
			kode_mk,
			idKelas: id_kelas,
			nama_mk,
			nama_kelas,
			nidn,
			jadwalKuliah: jadwalKuliah.map(
				({ hari, jam_mulai, jam_akhir, id_ruangan }) => ({
					hari,
					jam_mulai,
					jam_akhir,
					id_ruangan,
				}),
			),
		});

		if (result.status === "not_found") {
			return res.status(404).json({ message: "Kelas tidak ditemukan" });
		}

		return result.status === "conflict"
			? res.status(409).json(result)
			: res.status(200).json(result.data);
	} catch (error) {
		if (error instanceof Error && "code" in error && error.code === "P2034") {
			return res
				.status(409)
				.json({ message: "Jadwal berubah. Coba simpan lagi." });
		}

		console.error(error);
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/courses/:kodeMk", async (req: Request, res: Response) => {
	try {
		const kodeMk = req.params.kodeMk as string;
		const course = await courseDetail(kodeMk);

		if (!course) {
			return res.status(404).json({ message: "Course not found" });
		}

		return res.status(200).json(course);
	} catch (error) {
		console.error(error);
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.post(
	"/courses/import-file",
	protect,
	requireRole("admin"),
	createFileUploadEndpoint(createCourse, "Created Course", "Imported courses"),
);

//halaman aktivitas pengguna
router.get("/user-activity", async (_req: Request, res: Response) => {
	try {
		return res.status(200).json(await getAllUserActivity());
	} catch (error) {
		console.error(error);
		return res.status(500).json({ message: "Internal server error" });
	}
});

export default router;
