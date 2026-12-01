import express, { type Request, type Response } from "express";
import multer from "multer";
import XLSX from "xlsx";
import { protect } from "../middleware/protect"
import { requireRole } from "../middleware/requireRole";
import { getStatistics, getLatestActivity, getPresentationSchedule, getAllStudent, editStudent, getAllLecturer, addLecturer, editLecturer, addCourse, getAllUserActivity, studentDetail, lecturerDetail, courseDetail } from "../services/admin";
import { createStudent, getAllCourses, getStudent } from "../services/mahasiswa";
import { createLecturer, getLecturer } from "../services/lecturer";
import { createCourse } from "../services/courses";

const router = express.Router();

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
	}
})

//halaman dashboard
// Obtain overall statistics
router.get("/statistics", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		res.status(200).json(await getStatistics());
	} catch {
		res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/latest-activity", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		res.status(200).json(await getLatestActivity());
	} catch {
		res.status(500).json({ message: "Internal server error" })
	}
});

router.get("/presentation-schedule", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		res.status(200).json(await getPresentationSchedule())
	} catch {
		res.status(500).json({ message: "Internal server error" })
	}
});

//halaman manajemen mahasiswa
router.get("/student", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		res.status(200).json(await getAllStudent());
	} catch {
		res.status(500).json({ message: "Internal server error" });
	}
});

router.post("/student", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		const { npm, email, fullName } = req.body;

		if (!npm || !email || !fullName) {
			return res.status(400).json({ message: "Invalid fields" })
		};

		if (await getStudent({ npm, email })) {
			return res.status(409).json({ message: "Email or NPM already exist" })
		};

		return res.status(201).json(await createStudent({ npm, email, fullName }));
	} catch {
		return res.status(500).json({ message: "Internal server error" })
	}
});


function createFileUploadEndpoint<Row>(createFunction: (data: Row) => Promise<unknown>, successMessage: string) {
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

			return res.status(200).json({
				message: successMessage,
				rowsCreated: rows.length
			})
		} catch {
			return res.status(500).json({ message: "Internal server error" });
		}
	};
}

router.post(
	"/student/import-file",
	protect, requireRole("admin"), upload.single("file"),
	createFileUploadEndpoint(createStudent, "Imported student accounts")
);

router.get("/student/:npm", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		const npm = req.params.npm as string;
		const mahasiswa = await studentDetail(npm);

		if (!mahasiswa) {
			return res.status(404).json({
				message: "Student not found"
			});
		}

		return res.status(200).json(mahasiswa);
	} catch {
		return res.status(500).json({
			message: "Internal server error"
		});
	}
});

router.put("/student/:npm", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		const npmLama = req.params.npm as string;
		const { nama_lengkap, npmBaru, email, statusPengguna, idKelasDihapus } = req.body;

		if (!nama_lengkap || !npmBaru || !email || !statusPengguna) {
			return res.status(400).json({
				message: "All fields are required"
			});
		}

		const mahasiswa = await studentDetail(npmLama);

		if (!mahasiswa) {
			return res.status(404).json({
				message: "Student not found"
			});
		}

		return res.status(200).json(
			await editStudent(nama_lengkap, npmBaru, npmLama, email, statusPengguna, idKelasDihapus ?? []));

	} catch {
		return res.status(500).json({
			message: "Internal server error"
		});
	}
});

//halaman manajemen dosen
router.get("/lecturer", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		return res.status(200).json(await getAllLecturer());
	} catch {
		return res.status(500).json({ message: "Internal server error" })
	}
});

router.post("/lecturer", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		const { nama_lengkap, nidn, email } = req.body;

		if (!nama_lengkap || !nidn || !email) {
			return res.status(400).json({ message: "All fields is required" })
		}

		if (await getLecturer({ nidn: nidn })) {
			return res.status(409).json({ message: "Email or NIDN already exists" })
		}

		const data = await addLecturer(nama_lengkap, nidn, email);
		return res.status(200).json(data);
	} catch {
		return res.status(500).json({ message: "Internal server error" })
	}
});

router.get("/lecturer/:nidn", protect, requireRole("admin"), async (req: Request, res: Response) => {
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

router.put("/lecturer/:nidn", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		const nidnLama = req.params.nidn as string;

		const { nama_lengkap, nidnBaru, email, statusPengguna } = req.body;

		if (!nama_lengkap || !nidnBaru || !email || !statusPengguna) {
			return res.status(400).json({ message: "All fields are required" });
		}

		const dosen = await lecturerDetail(nidnLama);

		if (!dosen) {
			return res.status(404).json({ message: "Lecturer not found" });
		}

		return res.status(200).json(
			await editLecturer(nama_lengkap, nidnBaru, nidnLama, email, statusPengguna)
		);

	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.post(
	"/lecturer/import-file",
	protect, requireRole("admin"), upload.single("file"),
	createFileUploadEndpoint(createLecturer, "Imported lecturer accounts")
);

// Course management

router.get("/courses", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		return res.status(200).json(await getAllCourses());
	} catch {
		return res.status(500).json({ message: "Internal server error" })
	}
})

router.post("/courses", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		const { kodeMk, namaMk, namaKelas, nidn } = req.body;

		if (!kodeMk || !namaMk || !namaKelas || !nidn) {
			return res.status(400).json({ message: "All fields are required" });
		}

		if (await courseDetail(kodeMk)) {
			return res.status(409).json({ message: "Course already exists" });
		}

		if (!await getLecturer({ nidn })) {
			return res.status(404).json({ message: "Lecturer not found" });
		}

		const data = await addCourse(kodeMk, namaMk, namaKelas, nidn);
		return res.status(201).json(data);
	} catch (error) {
		console.error(error);
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/courses/:kodeMk", protect, requireRole("admin"), async (req: Request, res: Response) => {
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
	protect, requireRole("admin"),
	createFileUploadEndpoint(createCourse, "Imported courses")
);

//halaman aktivitas pengguna
router.get("/user-activity", protect, requireRole("admin"), async (req: Request, res: Response) => {
	try {
		return res.status(200).json(await getAllUserActivity());
	} catch (error) {
		console.error(error);
		return res.status(500).json({ message: "Internal server error" });
	}
});
export default router;
