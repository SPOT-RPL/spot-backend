import express, { type Request, type Response } from "express";
import { protect } from "../middleware/protect";
import { listLecturerClasses } from "../services/class";
import { getGroupDetail, setGroupMembers as saveGroup } from "../services/groups";
import { getLecturer, getLecturerStatistics as getStatistics } from "../services/lecturer";
import { getUserActivities as getLatestActivity } from "../services/pengguna";
import { createProject as addProject, findProject, getLecturerProjectDetail, saveRegistration } from "../services/projects";
import { checkScheduleConflict, getLecturerExamSchedule as getExamSchedule, getLecturerTeachingSchedule as getSchedule, getWeeklyPresentations, saveGroupSchedule } from "../services/schedule";

const router = express.Router();

//dashboard
router.get("/dashboard", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        const [statistics, presentation, activities] = await Promise.all([
            getStatistics(dosen.nidn),
            getWeeklyPresentations(dosen.nidn),
            getLatestActivity(req.UUID!)
        ]);

        return res.status(200).json({
            nama_lengkap: dosen.pengguna.nama_lengkap,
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
        return res.status(200).json(await getLatestActivity(req.UUID!));
    } catch {
        return res.status(500).json({ message: "Internal server error" });
    }
});

//jadwal mengajar
router.get("/teaching-schedule", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        return res.status(200).json(await getSchedule(dosen.nidn));
    } catch {
        return res.status(500).json({ message: "Internal server error" });
    }
});

//jadwal ujian
router.get("/exam-schedule", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        return res.status(200).json(await getExamSchedule(dosen.nidn));
    } catch {
        return res.status(500).json({ message: "Internal server error" });
    }
});

//dropdown mata kuliah di tambah tugas besar
router.get("/courses", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        return res.status(200).json(await listLecturerClasses(dosen.nidn));
    } catch {
        return res.status(500).json({ message: "Internal server error" });
    }
});

//kelola tugas besar + search (/projects?search=nama)
router.get("/projects", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        const search = typeof req.query.search === "string" ? req.query.search : "";

        return res.status(200).json(await findProject(dosen.nidn, search));
    } catch {
        return res.status(500).json({ message: "Internal server error" });
    }
});

//tambah tugas besar
router.post("/addProjects", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        const { idKelas, deskripsi, pendaftaranMulai, pendaftaranAkhir, jumlahKelompok, maksimalAnggota } = req.body;

        if (!idKelas || !deskripsi || !pendaftaranMulai || !pendaftaranAkhir || !jumlahKelompok || !maksimalAnggota) {
            return res.status(400).json({ message: "All the fields are required" });
        }

        if (new Date(pendaftaranMulai) > new Date(pendaftaranAkhir)) {
            return res.status(400).json({ message: "Invalid registration period" });
        }

        const data = await addProject(dosen.nidn, Number(idKelas), deskripsi, pendaftaranMulai, pendaftaranAkhir, Number(jumlahKelompok), Number(maksimalAnggota));

        if (!data) {
            return res.status(404).json({ message: "Kelas not found" });
        }

        return res.status(201).json(data);
    } catch {
        return res.status(500).json({ message: "Internal server error" });
    }
});

//kelola kelompok tugas besar
router.get("/projects/:idTubes", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        const data = await getLecturerProjectDetail(dosen.nidn, Number(req.params.idTubes));

        if (!data) {
            return res.status(404).json({ message: "Tugas besar not found" });
        }

        return res.status(200).json(data);
    } catch {
        return res.status(500).json({ message: "Internal server error" });
    }
});

//kelola kelompok tugas besar - pengaturan pendaftaran
router.put("/projects/:idTubes/registration", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        const { mulai, akhir, jumlahKelompok, maksimalAnggota, dibuka } = req.body;

        if (!mulai || !akhir || !jumlahKelompok || !maksimalAnggota || typeof dibuka !== "boolean") {
            return res.status(400).json({ message: "All the fields are required" });
        }

        if (new Date(mulai) > new Date(akhir)) {
            return res.status(400).json({ message: "Invalid registration period" });
        }

        const data = await saveRegistration(dosen.nidn, Number(req.params.idTubes), mulai, akhir, Number(jumlahKelompok), Number(maksimalAnggota), dibuka);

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

//detail kelompok
router.get("/groups/:groupId", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        const data = await getGroupDetail(dosen.nidn, Number(req.params.groupId));

        if (!data) {
            return res.status(404).json({ message: "Group not found" });
        }

        return res.status(200).json(data);
    } catch {
        return res.status(500).json({ message: "Internal server error" });
    }
});

//ubah anggota kelompok
router.put("/groups/:groupId", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        const { npmAnggota } = req.body;

        if (!Array.isArray(npmAnggota)) {
            return res.status(400).json({ message: "Invalid members" });
        }

        const data = await saveGroup(dosen.nidn, Number(req.params.groupId), npmAnggota);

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

//cek bentrok jadwal kelompok
router.get("/groups/:groupId/schedule", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        const { tanggal, jamMulai, jamSelesai } = req.query;

        if (typeof tanggal !== "string" ||
            typeof jamMulai !== "string" ||
            typeof jamSelesai !== "string" ||
            jamMulai >= jamSelesai) {
            return res.status(400).json({ message: "Invalid schedule data" });
        }

        const data = await checkScheduleConflict(dosen.nidn, Number(req.params.groupId), tanggal, jamMulai, jamSelesai);

        if (!data) {
            return res.status(404).json({ message: "Group not found" });
        }

        return res.status(200).json(data);
    } catch {
        return res.status(500).json({ message: "Internal server error" });
    }
});

//buat / ubah jadwal kelompok
router.post("/groups/:groupId/schedule", protect, async (req: Request, res: Response) => {
    try {
        const dosen = await getLecturer(req.UUID!);

        if (!dosen) {
            return res.status(404).json({ message: "Dosen not found" });
        }

        const { tanggal, jamMulai, jamSelesai, idRuangan } = req.body;

        if (!tanggal || !jamMulai || !jamSelesai || !idRuangan || jamMulai >= jamSelesai) {
            return res.status(400).json({ message: "Invalid schedule data" });
        }

        const data = await saveGroupSchedule(dosen.nidn, Number(req.params.groupId), tanggal, jamMulai, jamSelesai, Number(idRuangan));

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