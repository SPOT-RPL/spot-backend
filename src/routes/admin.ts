
import express, { type Request, type Response } from "express";
import { getAdminStatistics as getStatistics } from "../services/admin";
import { gantiDosenPengampu } from "../services/class";
import { addCourse, courseDetail, editCourse, getAllCourses } from "../services/course";
import { addLecturer, cekDosen, editLecturer, getAllLecturer, lecturerDetail } from "../services/lecturer";
import { addStudents, cekMahasiswa, editStudent, getAllStudent, studentDetail } from "../services/mahasiswa";
import { getAllUserActivity, getRecentUserActivities as getLatestActivity } from "../services/pengguna";
import { getPresentationSchedule } from "../services/schedule";
import { protect } from "../middleware/protect"
import prisma from "../lib/prisma";

const router = express.Router();


//halaman dashboard
router.get("/statistics", protect, async (req: Request, res: Response) => {
    try {
        res.status(200).json(await getStatistics());
    } catch {
        res.status(500).json({ message: "Internal server error" });
    }
});


router.get("/latest-activity", protect, async (req: Request, res: Response) => {
    try {
        res.status(200).json(await getLatestActivity());
    } catch {
        res.status(500).json({ message: "Internal server error" })
    }
});

router.get("/presentation-schedule", protect, async (req: Request, res: Response) => {
    try {
        res.status(200).json(await getPresentationSchedule())
    } catch {
        res.status(500).json({ message: "Internal server error" })
    }
});

//halaman manajemen mahasiswa
router.get("/student", protect, async (req: Request, res: Response) => {
    try {
        res.status(200).json(await getAllStudent());
    } catch {
        res.status(500).json({ message: "Internal server error" });
    }
});

router.post("/student", protect, async (req: Request, res: Response) => {
    try {
        const { nama_lengkap, npm, email } = req.body;

        if (!nama_lengkap || !npm || !email) {
            return res.status(400).json({ message: "All fields are required" })
        };

        if (await cekMahasiswa(npm, email)) {
            return res.status(409).json({ message: "Email or NPM already exist" })
        };

        const data = res.json(await addStudents(nama_lengkap, npm, email));
        return res.status(201).json(data)
    } catch {
        return res.status(500).json({ message: "Internal server error" })
    }
});

router.get("/student/:npm", protect, async (req: Request, res: Response) => {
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

router.put("/student/:npm", protect, async (req: Request, res: Response) => {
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
router.get("/lecturer", protect, async (req: Request, res: Response) => {
    try {
        return res.status(200).json(await getAllLecturer());
    } catch {
        return res.status(500).json({ message: "Internal server error" })
    }
});

router.post("/lecturer", protect, async (req: Request, res: Response) => {
    try {
        const { nama_lengkap, nidn, email } = req.body;

        if (!nama_lengkap || !nidn || !email) {
            return res.status(400).json({ message: "All fields is required" })
        }

        if (await cekDosen(nidn)) {
            return res.status(409).json({ message: "Email or NIDN already exists" })
        }

        const data = await addLecturer(nama_lengkap, nidn, email);
        return res.status(200).json(data);
    } catch {
        return res.status(500).json({ message: "Internal server error" })
    }
});

router.get("/lecturer/:nidn", protect, async (req: Request, res: Response) => {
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

router.put("/lecturer/:nidn", protect, async (req: Request, res: Response) => {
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

router.put("/gantiDosenPengampu", protect, async (req: Request, res: Response) => {
    const { idKelas, nidnDosenBaru } = req.body;
    res.json(await gantiDosenPengampu(idKelas, nidnDosenBaru));
});


//halaman manajemen matakuliah
router.get("/courses", protect, async (req: Request, res: Response) => {
    try {
        return res.status(200).json(await getAllCourses);
    } catch {
        return res.status(500).json({ message: "Internal server error" })
    }
})

router.post("/courses", protect, async (req: Request, res: Response) => {
    try {
        const { kodeMk, namaMk, namaKelas, nidn } = req.body;

        if (!kodeMk || !namaMk || !namaKelas || !nidn) {
            return res.status(400).json({ message: "All fields are required" });
        }

        if (await courseDetail(kodeMk)) {
            return res.status(409).json({ message: "Course already exists" });
        }

        if (!await cekDosen(nidn)) {
            return res.status(404).json({ message: "Lecturer not found" });
        }

        const data = await addCourse(kodeMk, namaMk, namaKelas, nidn);
        return res.status(201).json(data);
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Internal server error" });
    }
});

router.get("/courses/:kodeMk", protect, async (req: Request, res: Response) => {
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

//halaman aktivitas pengguna
router.get("/user-activity", protect, async (req: Request, res: Response) => {
    try {
        return res.status(200).json(await getAllUserActivity());
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Internal server error" });
    }
});
export default router;