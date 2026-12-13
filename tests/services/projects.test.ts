import { beforeEach, describe, it, expect } from "bun:test";
import { prismaMock } from "../context";
import type { statusPendaftaran } from "../../generated/prisma/enums";

const { setProjectGroupMembers, createProject, updateProject, setStudentProjectGroup } = await import("../../src/services/projects");

beforeEach(() => {
    prismaMock.kelas.findFirst.mockReset();

    prismaMock.tugasBesar.findFirst.mockReset();
    prismaMock.tugasBesar.create.mockReset();
    prismaMock.tugasBesar.update.mockReset();

    prismaMock.student.findMany.mockReset();

    prismaMock.kelompok.findFirst.mockReset();
    prismaMock.kelompok.findMany.mockReset();
    prismaMock.kelompok.update.mockReset();
    prismaMock.kelompok.updateMany.mockReset();
    prismaMock.kelompok.createMany.mockReset();
    prismaMock.kelompok.deleteMany.mockReset();

    prismaMock.anggotaKelompok.create.mockReset();
    prismaMock.anggotaKelompok.createMany.mockReset();
    prismaMock.anggotaKelompok.deleteMany.mockReset();

    prismaMock.$transaction.mockClear();
});

describe("setProjectGropMembers()", () => {
    it("Should return null when the group does not exist", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue(null);

        expect(await setProjectGroupMembers(1, ["6182401001"])).toBeNull();
    });

    it("Should throw when there are more members than the max", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue({ tugasBesar: { maksimal_kel: 1 } });

        await expect(setProjectGroupMembers(1, ["6182401001", "6182401002"])).rejects.toThrow("Group is full");

        expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it("Should remove duplicate npm and mark the group penuh when full", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue({ tugasBesar: { maksimal_kel: 2 } });

        await setProjectGroupMembers(1, ["6182401001", "6182401001", "6182401002"]);

        expect(prismaMock.anggotaKelompok.createMany.mock.calls[0]![0].data).toHaveLength(2);
        expect(prismaMock.kelompok.update).toHaveBeenCalledWith({
            where: { id_kelompok: 1 },
            data: { statusKelompok: "Penuh" },
        });
    });

    it("Should mark the group Terbuka when there is still room", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue({ tugasBesar: { maksimal_kel: 3 } });

        await setProjectGroupMembers(1, ["6182401001"]);

        expect(prismaMock.kelompok.update.mock.calls[0]![0].data.statusKelompok).toBe("Terbuka");
    });
});

describe("createProject()", () => {
    const input = {
        nidn: "0000000001",
        idKelas: 1,
        deskripsi: "Tubes RPL",
        pendaftaranMulai: "2026-12-01",
        pendaftaranAkhir: "2026-12-31",
        jumlahKelompok: 3,
        maksimalAnggota: 4,
    };

    it("Should return null when the class is not the lecturer's", async () => {
        prismaMock.kelas.findFirst.mockResolvedValue(null);

        expect(await createProject(input)).toBeNull();
        expect(prismaMock.tugasBesar.create).not.toHaveBeenCalled();
    });

    it("should create the project with the right number of groups", async () => {
        prismaMock.kelas.findFirst.mockResolvedValue({ id_kelas: 1 });
        prismaMock.tugasBesar.create.mockResolvedValue({ id_tubes: 1 });

        await createProject(input);

        const data = prismaMock.tugasBesar.create.mock.calls[0]![0].data;
        expect(data.kelompok.create).toHaveLength(3);
        expect(data.status_tugas_besar).toBe("Pendaftaran");
    });
});

describe("updateProject()", () => {
    const input = {
        projectId: 1,
        description: "Tubes RPL",
        start: "2026-12-01",
        end: "2026-12-31",
        groupAmount: 2,
        maxGroupSize: 3,
        registrationStatus: "Terbuka" as statusPendaftaran,
    };
    const group = (id: number, members: number) => ({
        id_kelompok: id,
        _count: { anggotaKelompok: members },
        jadwalPresentasi: null,
    });

    it("Should return null when the project does not exist", async () => {
        prismaMock.tugasBesar.findFirst.mockResolvedValue(null);

        expect(await updateProject(input)).toBeNull();
    });

    it("Should throw when a group already has more members than the new max", async () => {
        prismaMock.tugasBesar.findFirst.mockResolvedValue({ kelompok: [group(1, 4), group(2, 0)] });

        await expect(updateProject(input)).rejects.toThrow("Capacity too small");
    });

    it("Should throw when there are not enough empty groups to remove", async () => {
        prismaMock.tugasBesar.findFirst.mockResolvedValue({
            kelompok: [group(3, 1), group(2, 1), group(1, 0)],
        });

        await expect(updateProject({ ...input, groupAmount: 1 })).rejects.toThrow("Not enough empty groups");
    });

    it("Should add the missing groups", async () => {
        prismaMock.tugasBesar.findFirst.mockResolvedValue({ kelompok: [group(1, 0)] });

        await updateProject({ ...input, groupAmount: 3 });

        expect(prismaMock.kelompok.createMany.mock.calls[0]![0].data).toHaveLength(2);
        expect(prismaMock.kelompok.deleteMany).not.toHaveBeenCalled();
        expect(prismaMock.tugasBesar.update).toHaveBeenCalledTimes(1);
    });

    it("Should delete only empty groups when reducing", async () => {
        prismaMock.tugasBesar.findFirst.mockResolvedValue({
            kelompok: [group(3, 0), group(2, 2), group(1, 0)],
        });

        await updateProject({ ...input, groupAmount: 2 });

        expect(prismaMock.kelompok.deleteMany).toHaveBeenCalledWith({
            where: { id_kelompok: { in: [3] } },
        });
        expect(prismaMock.kelompok.createMany).not.toHaveBeenCalled();
    });
});

describe("setStudentProjectGroup()", () => {
    const npm = "6182401001";
    const day = 24 * 60 * 60 * 1000;
    const target = (overrides: any = {}, members = 0) => ({
        id_kelompok: 2,
        id_tubes: 1,
        _count: { anggotaKelompok: members },
        tugasBesar: {
            maksimal_kel: 2,
            status_tugas_besar: "Pendaftaran",
            pendaftaran_mulai: new Date(Date.now() - day),
            pendaftaran_akhir: new Date(Date.now() + day),
            ...overrides,
        },
    });

    it("should return null when the group is not in the student's class", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue(null);

        expect(await setStudentProjectGroup(npm, 2)).toBeNull();
    });

    it("should do nothing when the student is already in that group", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue(target());
        prismaMock.kelompok.findMany.mockResolvedValue([{ id_kelompok: 2, _count: { anggotaKelompok: 1 } }]);

        const result = await setStudentProjectGroup(npm, 2);

        expect(result).toEqual({ npm_mahasiswa: npm, id_kelompok: 2 });
        expect(prismaMock.anggotaKelompok.create).not.toHaveBeenCalled();
    });

    it("should throw when the project is not in Pendaftaran", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue(target({ status_tugas_besar: "Presentasi" }));
        prismaMock.kelompok.findMany.mockResolvedValue([]);

        await expect(setStudentProjectGroup(npm, 2)).rejects.toThrow("Registration is closed");
    });

    it("should throw when the registration date has passed", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue(
            target({ pendaftaran_akhir: new Date(Date.now() - day) }),
        );
        prismaMock.kelompok.findMany.mockResolvedValue([]);

        await expect(setStudentProjectGroup(npm, 2)).rejects.toThrow("Registration is closed");
    });

    it("should throw when the target group is full", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue(target({}, 2));
        prismaMock.kelompok.findMany.mockResolvedValue([]);

        await expect(setStudentProjectGroup(npm, 2)).rejects.toThrow("Group is full");
        expect(prismaMock.anggotaKelompok.create).not.toHaveBeenCalled();
    });

    it("should move the student and update both group statuses", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue(target({}, 1));
        prismaMock.kelompok.findMany.mockResolvedValue([{ id_kelompok: 1, _count: { anggotaKelompok: 2 } }]);

        await setStudentProjectGroup(npm, 2);

        expect(prismaMock.anggotaKelompok.deleteMany).toHaveBeenCalledWith({
            where: { npm_mahasiswa: npm, id_kelompok: { in: [1] } },
        });
        expect(prismaMock.anggotaKelompok.create).toHaveBeenCalledWith({
            data: { npm_mahasiswa: npm, id_kelompok: 2 },
        });

        expect(prismaMock.kelompok.updateMany).toHaveBeenCalledWith({
            where: { id_kelompok: { in: [2] } },
            data: { statusKelompok: "Penuh" },
        });
        expect(prismaMock.kelompok.updateMany).toHaveBeenCalledWith({
            where: { id_kelompok: { in: [1] } },
            data: { statusKelompok: "Terbuka" },
        });
    });
});