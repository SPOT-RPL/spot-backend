import express, { type Request, type Response } from "express";
import multer from "multer";
import XLSX from "xlsx";
import { protect } from "../middleware/protect";
import { requireRole } from "../middleware/requireRole";
import { getAdminStatistics, getLatestActivity } from "../services/admin";
import {
	createStudent,
	deleteStudent,
	createStudents,
	getAllStudent,
	getStudent,
	studentDetail,
	updateStudent,
	type StudentCreateReturn,
} from "../services/student";
import {
	createLecturer,
	createLecturers,
	deleteLecturer,
	getAllLecturer,
	getAllLecturerReports,
	getLecturer,
	lecturerDetail,
	updateLecturer,
	updateLecturerReportStatus,
	type LecturerCreateReturn,
} from "../services/lecturer";
import {
	courseDetail,
	createCourse,
	createCourses,
	deleteCourse,
	getAllCourse,
	getCourse,
	updateCourse,
} from "../services/course";
import {
	createExamSchedule,
	createExamSchedules,
	deleteExamSchedule,
	getAllExamSchedule,
	getExamSchedule,
	getLecturerExamSchedule,
	getPresentationSchedule,
	updateExamSchedule,
} from "../services/schedule";
import { getAllUserActivity, getUser } from "../services/user";
import { Hari } from "../../generated/prisma/enums";
import { createActivity } from "../services/activity";
import type { jadwalUjian } from "../../generated/prisma/client";
import { report } from "node:process";
import { getRooms } from "../services/rooms";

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
		const { npm, email, fullName } = req.body ?? {};

		if (!npm || !email || !fullName) {
			return res.status(400).json({ message: "Missing required fields" });
		}

		if ((await getStudent({ npm })) || (await getUser({ email }))) {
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

router.delete("/student", async (req: Request, res: Response) => {
	try {
		const npm = req.query.npm as string;
		const student = await getStudent({ npm });
		if (!student) {
			return res.status(404).json({ message: "Student not found" });
		}
		await deleteStudent(npm, student.UUID);

		await createActivity({
			userUUID: req.UUID!,
			type: "Delete Student Account",
			detail: `Deleted Student Account: \n-NPM: ${npm}`,
		});

		return res.status(200).json({ message: "Student deleted" });
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

function createFileUploadEndpoint<Type, ReturnType>(
	createFunction: (data: Type[]) => Promise<ReturnType>,
	successFunc: (
		req: Request,
		res: Response,
		data: ReturnType,
	) => Promise<unknown>,
) {
	return async (req: Request, res: Response) => {
		try {
			if (!req.file) {
				return res.status(400).json({ message: "No file provided" });
			}

			const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
			const sheetName = workbook.SheetNames[0]!;
			const worksheet = workbook.Sheets[sheetName]!;

			const rows = XLSX.utils.sheet_to_json<Type>(worksheet, {
				defval: null,
				raw: false,
			});

			if (rows.length === 0) {
				return res.status(400).json({ message: "Uploaded empty file" });
			}

			const result = await createFunction(rows);

			return await successFunc(req, res, result);
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: "Internal server error" });
		}
	};
}

function generateExcel<Type>(data: Type[]) {
	const worksheet = XLSX.utils.json_to_sheet(data);
	const workbook = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(workbook, worksheet, "Students");
	return XLSX.write(workbook, {
		type: "buffer",
		bookType: "xlsx",
	});
}

router.post(
	"/student/import-file",
	upload.single("file"),
	createFileUploadEndpoint(
		createStudents,
		async (req: Request, res: Response, result) => {
			if (typeof result[0] === "number") {
				return res.status(422).json({
					message: "Unable to import file",
					failures: result,
				});
			}

			await createActivity({
				userUUID: req.UUID!,
				type: "Created Student Account",
				detail: `Created ${result.length} new data`,
			});

			return res
				.status(200)
				.attachment("student-accounts.xlsx")
				.type(
					"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
				)
				.send(generateExcel(result as StudentCreateReturn[]));
		},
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
		const { fullName, npm, email, status, idKelasDihapus } = req.body ?? {};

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

		if (npm !== oldNpm && (await getStudent({ npm }))) {
			return res.status(409).json({ message: "NPM already exist" });
		}

		if (email !== student.pengguna.email && (await getUser({ email }))) {
			return res.status(409).json({ message: "Email already exist" });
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

		if ((await getLecturer({ nidn })) || (await getUser({ email }))) {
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

router.delete("/lecturer", async (req: Request, res: Response) => {
	try {
		const nidn = req.query.nidn as string;
		if (!nidn) {
			return res.status(400).json({ message: "NIDN is required" })
		}

		const lecturer = await getLecturer({ nidn });
		if (!lecturer) {
			return res.status(404).json({ message: "Lecturer not found" });
		}

		const detail = await lecturerDetail(nidn);
		if (detail && detail.kelas.length > 0) {
			return res.status(409).json({ message: "Lecturer still has classes" });
		}

		const exams = await getLecturerExamSchedule(nidn);
		if (exams.length > 0) {
			return res.status(409).json({ message: "Lecturer still supervises exams" });
		}

		await deleteLecturer(nidn, lecturer.UUID);

		await createActivity({
			userUUID: req.UUID!,
			type: "Delete Lecturer Account",
			detail: `Deleted Lecturer Account: \n-NIDN: ${nidn}`,
		});

		return res.status(200).json({ message: "Lecturer deleted" });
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

		const { fullName, nidn, email, status } = req.body ?? {};

		if (!fullName || !nidn || !email || !status) {
			return res.status(400).json({ message: "All fields are required" });
		}

		const dosen = await lecturerDetail(oldNidn);

		if (!dosen) {
			return res.status(404).json({ message: "Lecturer not found" });
		}

		if (nidn !== oldNidn && (await getLecturer({ nidn }))) {
			return res.status(409).json({ message: "NIDN already exist" });
		}

		if (email !== dosen.pengguna.email && (await getUser({ email }))) {
			return res.status(409).json({ message: "Email already exist" });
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
		createLecturers,
		async (req: Request, res: Response, result) => {
			if (typeof result[0] === "number") {
				return res.status(422).json({
					message: "Unable to import file",
					failures: result,
				});
			}

			await createActivity({
				userUUID: req.UUID!,
				type: "Created Lecturer Account",
				detail: `Created ${result.length} new data`,
			});

			return res
				.status(200)
				.attachment("lecturer-accounts.xlsx")
				.type(
					"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
				)
				.send(generateExcel(result as LecturerCreateReturn[]));
		},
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

router.delete("/courses", async (req: Request, res: Response) => {
	try {
		const kode_mk = req.query.kode_mk as string;
		const course = await getCourse(kode_mk);
		if (!course) {
			return res.status(404).json({ message: "Course not found" });
		}
		await deleteCourse(kode_mk);

		await createActivity({
			userUUID: req.UUID!,
			type: "Delete Course",
			detail: `Deleted Course: \n-Kode_MK: ${kode_mk}`,
		});

		return res.status(200).json({ message: "Course deleted" });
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
	upload.single("file"),
	createFileUploadEndpoint(
		createCourses,
		async (req: Request, res: Response, result) => {
			if (typeof result[0] === "number") {
				return res.status(422).json({
					message: "Unable to import file",
					failures: result,
				});
			}

			await createActivity({
				userUUID: req.UUID!,
				type: "Created Course",
				detail: `Created ${result.length} new data`,
			});

			return res.status(201).json(result);
		},
	),
);

router.get("/exam-schedule", async (_req: Request, res: Response) => {
	return res.status(200).json(await getAllExamSchedule());
});

router.get("/exam-schedule/:examId", async (req: Request, res: Response) => {
	const examId = Number(req.params.examId);
	const data = await getExamSchedule(examId);

	if (!data)
		return res.status(404).json({ message: "Exam schedule not found" });

	return res.status(200).json(data);
});

router.post("/exam-schedule", async (req: Request, res: Response) => {
	try {
		const {
			kode_mk,
			id_ruangan,
			tanggal,
			jam_mulai,
			jam_selesai,
			nidnDosenPengawas,
		} = req.body ?? {};

		if (
			!kode_mk ||
			!id_ruangan ||
			!tanggal ||
			!jam_mulai ||
			!jam_selesai ||
			!nidnDosenPengawas
		) {
			return res.status(400).json({ message: "Missing required fields" });
		}

		const roomId = Number(id_ruangan);
		const examDate = new Date(`${tanggal}T00:00:00Z`);
		const timeFormat = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

		if (
			!Number.isSafeInteger(roomId) ||
			roomId <= 0 ||
			Number.isNaN(examDate.getTime()) ||
			examDate.toISOString().slice(0, 10) !== tanggal ||
			!timeFormat.test(jam_mulai) ||
			!timeFormat.test(jam_selesai) ||
			jam_mulai >= jam_selesai
		) {
			return res
				.status(400)
				.json({ message: "Invalid room, date, or exam time" });
		}

		const result = await createExamSchedule({
			kode_mk,
			id_ruangan: roomId,
			tanggal: examDate,
			jam_mulai,
			jam_selesai,
			nidnDosenPengawas,
		});

		if (result.status == "conflict") {
			return res
				.status(409)
				.json({ message: "Room or supervisor already has an exam" });
		}

		if (result.status !== "saved") {
			return res
				.status(500)
				.json({ message: "Exam schedule could not be created" });
		}

		await createActivity({
			userUUID: req.UUID!,
			type: "Created Exam Schedule",
			detail: `Course: ${kode_mk}\nDate: ${tanggal}\nTime: ${jam_mulai}–${jam_selesai}`,
		});

		return res.status(200).json(result.data	)
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.put("/exam-schedule/:examId", async (req: Request, res: Response) => {
	try {
		const examId = Number(req.params.examId);
		const {
			kode_mk,
			id_ruangan,
			tanggal,
			jam_mulai,
			jam_selesai,
			nidnDosenPengawas,
		} = req.body ?? {};

		if (
			!kode_mk ||
			!id_ruangan ||
			!tanggal ||
			!jam_mulai ||
			!jam_selesai ||
			!nidnDosenPengawas
		) {
			return res.status(400).json({ message: "Missing required fields" });
		}

		const roomId = Number(id_ruangan);
		const examDate = new Date(`${tanggal}T00:00:00Z`);
		const timeFormat = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

		if (
			!Number.isSafeInteger(examId) ||
			examId <= 0 ||
			!Number.isSafeInteger(roomId) ||
			roomId <= 0
		) {
			return res.status(400).json({ message: "Invalid exam or room ID" });
		}

		if (
			Number.isNaN(examDate.getTime()) ||
			examDate.toISOString().slice(0, 10) !== tanggal
		) {
			return res.status(400).json({ message: "Invalid exam date" });
		}

		if (
			!timeFormat.test(jam_mulai) ||
			!timeFormat.test(jam_selesai) ||
			jam_mulai >= jam_selesai
		) {
			return res.status(400).json({ message: "Invalid exam time" });
		}

		const result = await updateExamSchedule(examId, {
			kode_mk,
			id_ruangan: roomId,
			tanggal: examDate,
			jam_mulai,
			jam_selesai,
			nidnDosenPengawas,
		});

		if (result.status === "not_found") {
			return res.status(404).json({ message: "Exam schedule not found" });
		}

		if (result.status === "conflict") {
			return res
				.status(409)
				.json({ message: "Room or supervisor already has an exam" });
		}

		await createActivity({
			userUUID: req.UUID!,
			type: "Updated Exam Schedule",
			detail: `Updated exam schedule:\n- Course: ${kode_mk}\n- Date: ${tanggal}\n- Time: ${jam_mulai}–${jam_selesai}\n- Room ID: ${roomId}\n- Supervisor: ${nidnDosenPengawas}`,
		});

		return res.status(200).json(result.data);
	} catch {
		return res.status(500).json({ message: "Internal server error" });
	}
});

router.delete("/exam-schedule", async (req: Request, res: Response) => {
	try {
		const examId = Number(req.query.examId);
		if (!Number.isSafeInteger(examId) || examId <= 0) {
			return res.status(400).json({ message: "Invalid exam" });
		}

		const exam = await getExamSchedule(examId);
		if (!exam) {
			return res.status(404).json({ message: "Exam schedule not found" });
		}

		await deleteExamSchedule(examId);
		await createActivity({
			userUUID: req.UUID!,
			type: "Delete Exam Schedule",
			detail: `Deleted Exam Schedule: \n-Exam ID: ${examId}\n-Course: ${exam.kode_mk}`,
		});
		return res.status(200).json({ message: "Exam schedule deleted" });
	} catch {
		return res.status(500).json({ message: "Internal server Error" });
	}
})

router.post(
	"/exam-schedule/import-file",
	upload.single("file"),
	createFileUploadEndpoint(
		createExamSchedules,
		async (req: Request, res: Response, result) => {
			if (typeof result[0] === "number") {
				return res.status(422).json({
					message: "Unable to import file",
					failures: result,
				});
			}

			await createActivity({
				userUUID: req.UUID!,
				type: "Created Exam Schedule",
				detail: `Created ${result.length} new data`,
			});

			return res.status(201).json(result);
		},
	),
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

//halaman Ganti Dosen Pengawas
router.get("/lecturer-reports", async (req: Request, res: Response) => {
	try {
		const data = await getAllLecturerReports();
		return res.status(200).json(data);
	} catch {
		return res.status(500).json({ message: "Internal server error" })
	}
})

router.put("/lecturer-reports/:reportId", async (req : Request, res : Response) =>{
	try {
		const reportId = Number(req.params.reportId);
		const {statusLaporan} = req.body ?? {};

		if (!Number.isSafeInteger(reportId) || reportId <= 0){
			return res.status(400).json({messaage : "Invalid report Id"});
		}

		if (statusLaporan !== "Approved" && statusLaporan !== "Decline"){
			return res.status(400).json({message : "Status must be Approved or Decline"});
		} 

		const result = await updateLecturerReportStatus(reportId, statusLaporan);

		if(result === "not_found"){
			return res.status(404).json({message : "report not found"});
		}

		if(result === "conflict"){
			return res.status(404).json({message : "replacement lecturer already has an exam in that time"});
		}

		await createActivity({
			userUUID : req.UUID!,
			type : "Updated Lecturer Report",
			detail : `Report ID ${reportId}\nStatus : ${statusLaporan}`
		})

		return res.status(200).json({message : "Report updated"});
	}catch {
		return res.status(500).json({message : "Internal server"})
	}
});

router.get("/rooms", async (_req: Request, res: Response) => {
  try {
    return res.status(200).json(await getRooms())
  } catch {
    return res.status(500).json({ message: "Internal server error"})
  }
})

export default router;
