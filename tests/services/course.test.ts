import { beforeEach, describe, it, expect } from "bun:test";
import { prismaMock } from "../context";
import type { Hari } from "../../generated/prisma/enums";

const { updateCourse, createCourses } = await import("../../src/services/course");

beforeEach(() => {
    prismaMock.matakuliah.create.mockReset();
    prismaMock.matakuliah.update.mockReset();
    prismaMock.kelas.findFirst.mockReset();
    prismaMock.jadwalKuliah.findFirst.mockReset();
    prismaMock.jadwalKuliah.deleteMany.mockReset();
    prismaMock.$transaction.mockClear();
    prismaMock.$executeRaw.mockClear();
});

describe("createCourses()", () => {
    const rows = [
        {
            kode_mk: "IF101", nama_mk: "RPL", nama_kelas: "A", nidn: "0000000001",
            hari: "Senin" as Hari, jam_mulai: "08:00", jam_akhir: "10:00", id_ruangan: "1"
        },
        {
            kode_mk: "IF102", nama_mk: "Basis Data", nama_kelas: "B", nidn: "0000000002",
            hari: "Selasa" as Hari, jam_mulai: "10:00", jam_akhir: "12:00", id_ruangan: "2"
        },
    ];

    it("Should create every course and turn id_ruangan into a number", async () => {
        prismaMock.matakuliah.create.mockImplementation(async ({ data }: any) => data);

        const result = await createCourses(rows);

        expect(result).toHaveLength(2);
        expect(prismaMock.matakuliah.create.mock.calls[0]![0].data).toEqual({
            kode_mk: "IF101",
            nama_mk: "RPL",
            kelas: {
                create: {
                    nama_kelas: "A",
                    dosen: { connect: { nidn: "0000000001" } },
                    jadwalKuliah: {
                        createMany: {
                            data: [{ hari: "Senin", jam_mulai: "08:00", jam_akhir: "10:00", id_ruangan: 1 }],
                        },
                    },
                },
            },
        });
    });

    it("Should return the failed row numbers and roll back that row", async () => {
        prismaMock.matakuliah.create
            .mockResolvedValueOnce({ kode_mk: "IF101" })
            .mockRejectedValueOnce(new Error("Unique constraint failed"));

        const result = await createCourses(rows);

        expect(result).toEqual([3]);
        const sql = prismaMock.$executeRaw.mock.calls.map((c: any) => c[0].join(""));
        expect(sql).toContain("ROLLBACK TO SAVEPOINT course_file_import");
    });

    it("Should rethrow errors that are not import errors", async () => {
        prismaMock.$transaction.mockImplementationOnce(async () => {
            throw new Error("DB down");
        });

        await expect(createCourses(rows)).rejects.toThrow("DB down");
    });
});

describe("updateCourse()", () => {
    const input = {
        kode_mk: "IF101",
        idKelas: 1,
        nama_mk: "RPL",
        nama_kelas: "A",
        nidn: "0000000001",
        jadwalKuliah: [
            { hari: "Senin" as Hari, jam_mulai: "08:00", jam_akhir: "10:00", id_ruangan: 1 },
        ],
    };

    it("Should return not_found when the class is not in the course", async () => {
        prismaMock.kelas.findFirst.mockResolvedValue(null);

        const result = await updateCourse(input);
        expect(result.status).toBe("not_found");
        expect(prismaMock.matakuliah.update).not.toHaveBeenCalled();
    });

    it("Should return conflict when the new sessions clash with each other", async () => {
        prismaMock.kelas.findFirst.mockResolvedValue({ id_kelas: 1 });

        const result = await updateCourse(
            {
                ...input,
                jadwalKuliah: [
                    { hari: "Senin" as Hari, jam_mulai: "08:00", jam_akhir: "10:00", id_ruangan: 1 },
                    { hari: "Senin" as Hari, jam_mulai: "08:00", jam_akhir: "10:00", id_ruangan: 2 }
                ],
            });
        expect(result.status).toBe("conflict");
        expect((result as any).message).toBe("Ada sesi yang saling bentrok dalam jadwal baru");
        expect(prismaMock.jadwalKuliah.findFirst).not.toHaveBeenCalled();
    });

    it("should return a lecturer conflict when the lecturer already teaches then", async () => {
        prismaMock.kelas.findFirst.mockResolvedValue({ id_kelas: 1 });
        prismaMock.jadwalKuliah.findFirst.mockResolvedValue({
            kelas: { nidn: "0000000001", kode_mk: "IF999", nama_kelas: "C" },
        });

        const result = await updateCourse(input);

        expect(result.status).toBe("conflict");
        expect((result as any).message).toBe("Dosen sudah mengajar pada jam tersebut");

        expect(prismaMock.jadwalKuliah.deleteMany).not.toHaveBeenCalled();
    });

    it("should return a room conflict when another lecturer uses the room", async () => {
		prismaMock.kelas.findFirst.mockResolvedValue({ id_kelas: 1 });
		prismaMock.jadwalKuliah.findFirst.mockResolvedValue({
			kelas: { nidn: "0000000009", kode_mk: "IF999", nama_kelas: "C" },
		});

		const result = await updateCourse(input);

		expect((result as any).message).toBe("Ruangan sudah dipakai pada jam tersebut");
		expect(prismaMock.matakuliah.update).not.toHaveBeenCalled();
	});

    it("should replace the old sessions and update the course when there is no conflict", async () => {
		prismaMock.kelas.findFirst.mockResolvedValue({ id_kelas: 1 });
		prismaMock.jadwalKuliah.findFirst.mockResolvedValue(null);
		prismaMock.matakuliah.update.mockResolvedValue({ kode_mk: "IF101" });

		const result = await updateCourse(input);

		expect(result.status).toBe("updated");
		expect(prismaMock.jadwalKuliah.deleteMany).toHaveBeenCalledWith({
			where: { id_kelas: 1 },
		});
		expect(prismaMock.matakuliah.update).toHaveBeenCalledTimes(1);
		expect((result as any).data).toEqual({ kode_mk: "IF101" });
	});
});
 