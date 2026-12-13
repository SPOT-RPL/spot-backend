import { beforeEach, describe, it, expect } from "bun:test";
import { prismaMock } from "../context";
import { Prisma } from "../../generated/prisma/client";

const { checkScheduleConflict, saveGroupSchedule, createExamSchedule, createExamSchedules, updateExamSchedule, deleteGroupSchedule } = await import("../../src/services/schedule");

beforeEach(() => {
    prismaMock.kelompok.findFirst.mockReset();

    prismaMock.anggotaKelompok.findMany.mockReset();

    prismaMock.jadwalPresentasi.findFirst.mockReset();
    prismaMock.jadwalPresentasi.findMany.mockReset();
    prismaMock.jadwalPresentasi.create.mockReset();
    prismaMock.jadwalPresentasi.update.mockReset();
    prismaMock.jadwalPresentasi.delete.mockReset();

    prismaMock.jadwalUjian.findFirst.mockReset();
    prismaMock.jadwalUjian.findUnique.mockReset();
    prismaMock.jadwalUjian.create.mockReset();
    prismaMock.jadwalUjian.update.mockReset();

    prismaMock.$transaction.mockClear();
    prismaMock.$executeRaw.mockClear();
});

describe("checkScheduleConflict()", () => {
    it("Should return null when the group is not the lecturer's", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue(null);

        expect(await checkScheduleConflict("0000000001", 1, "2026-12-20", "08:00", "10:00")).toBeNull();
    });

    it("Should return bentrok false when no member has another presentation", async () => {
        prismaMock.kelompok.findFirst.mockResolvedValue({ anggotaKelompok: [{ npm_mahasiswa: "6182401001" }] });
        prismaMock.jadwalPresentasi.findFirst.mockResolvedValue(null);

        const result = await checkScheduleConflict("0000000001", 1, "2026-12-20", "08:00", "10:00");
        expect(result).toEqual({ bentrok: false, konflik: null });
    });

    it("Should return bentrok true and search with the members' npm", async () => {
        const konflik = { id_kelompok: 2, jam_mulai: "09:00", jam_selesai: "11:00" };
        prismaMock.kelompok.findFirst.mockResolvedValue({ anggotaKelompok: [{ npm_mahasiswa: "6182401001" }] });
        prismaMock.jadwalPresentasi.findFirst.mockResolvedValue(konflik);

        const result = await checkScheduleConflict("0000000001", 1, "2026-12-20", "08:00", "10:00");

        expect(result).toEqual({ bentrok: true, konflik });
        const where = prismaMock.jadwalPresentasi.findFirst.mock.calls[0]![0].where;
        expect(where.id_kelompok).toEqual({ not: 1 });
        expect(where.kelompok.anggotaKelompok.some.npm_mahasiswa).toEqual({ in: ["6182401001"] });
    });

    describe("saveGroupSchedule()", () => {
        const save = () => saveGroupSchedule("0000000001", 1, "2026-12-20", "08:00", "10:00", 1);

        beforeEach(() => {
            prismaMock.kelompok.findFirst.mockResolvedValue({ anggotaKelompok: [] });
        });

        it("Should return null when the group is not the lecturer's", async () => {
            prismaMock.kelompok.findFirst.mockResolvedValue(null);
            expect(await save()).toBeNull();
        });

        it("Should return the conflict when and save nothing", async () => {
            prismaMock.jadwalPresentasi.findFirst.mockResolvedValueOnce({ id_kelompok: 2, jam_mulai: "09:00", jam_selesai: "11:00" });

            const result = await save();
            expect(result).toEqual({ bentrok: true, konflik: { id_kelompok: 2, jam_mulai: "09:00", jam_selesai: "11:00" } });
            expect(prismaMock.jadwalPresentasi.create).not.toHaveBeenCalled();
            expect(prismaMock.jadwalPresentasi.update).not.toHaveBeenCalled();
        })

        it("Should update the old schedule when the group already has one", async () => {
            prismaMock.jadwalPresentasi.findFirst
                .mockResolvedValueOnce(null)               // conflict check
                .mockResolvedValueOnce({ id_jadwal: 7 });  // old schedule

            await save();

            expect(prismaMock.jadwalPresentasi.update.mock.calls[0]![0].where).toEqual({ id_jadwal: 7 });
            expect(prismaMock.jadwalPresentasi.create).not.toHaveBeenCalled();
        });

        it("should create a new schedule when the group has none", async () => {
            prismaMock.jadwalPresentasi.findFirst.mockResolvedValue(null);

            await save();

            expect(prismaMock.jadwalPresentasi.create).toHaveBeenCalledWith({
                data: {
                    tanggal: new Date("2026-12-20T00:00:00.000Z"),
                    jam_mulai: "08:00",
                    jam_selesai: "10:00",
                    id_ruangan: 1,
                    id_kelompok: 1,
                },
            });
        });
    });
});

const exam = {
	kode_mk: "IF101",
	id_ruangan: 1,
	tanggal: new Date("2026-12-20T00:00:00Z"),
	jam_mulai: "08:00",
	jam_selesai: "10:00",
	nidnDosenPengawas: "0000000001",
};


describe("createExamSchedule()", () => {
	it("should return conflict when the room or supervisor is taken", async () => {
		prismaMock.jadwalUjian.findFirst.mockResolvedValue({ id_jadwalUjian: 2 });

		const result = await createExamSchedule(exam);

		expect(result.status).toBe("conflict");
		expect(prismaMock.jadwalUjian.create).not.toHaveBeenCalled();
	});

	it("should save when there is no conflict", async () => {
		prismaMock.jadwalUjian.findFirst.mockResolvedValue(null);
		prismaMock.jadwalUjian.create.mockResolvedValue({ id_jadwalUjian: 1 });

		const result = await createExamSchedule(exam);

		expect(result).toEqual({ status: "saved", data: { id_jadwalUjian: 1 } });
		expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
	});

	it("should use the given tx and not open a new transaction", async () => {
		prismaMock.jadwalUjian.findFirst.mockResolvedValue(null);

		await createExamSchedule(exam, prismaMock as any);

		expect(prismaMock.$transaction).not.toHaveBeenCalled();
	});
});

describe("updateExamSchedule()", () => {
	it("should return not_found when the exam does not exist", async () => {
		prismaMock.jadwalUjian.findUnique.mockResolvedValue(null);

		const result = await updateExamSchedule(1, exam);

		expect(result.status).toBe("not_found");
		expect(prismaMock.jadwalUjian.update).not.toHaveBeenCalled();
	});

	it("should ignore its own exam when checking conflicts", async () => {
		prismaMock.jadwalUjian.findUnique.mockResolvedValue({ id_jadwalUjian: 1 });
		prismaMock.jadwalUjian.findFirst.mockResolvedValue({ id_jadwalUjian: 2 });

		const result = await updateExamSchedule(1, exam);

		expect(result.status).toBe("conflict");
		expect(prismaMock.jadwalUjian.findFirst.mock.calls[0]![0].where.id_jadwalUjian).toEqual({ not: 1 });
	});

	it("should update the exam when there is no conflict", async () => {
		prismaMock.jadwalUjian.findUnique.mockResolvedValue({ id_jadwalUjian: 1 });
		prismaMock.jadwalUjian.findFirst.mockResolvedValue(null);
		prismaMock.jadwalUjian.update.mockResolvedValue({ id_jadwalUjian: 1 });

		const result = await updateExamSchedule(1, exam);

		expect(result.status).toBe("saved");
		expect(prismaMock.jadwalUjian.update).toHaveBeenCalledWith({
			where: { id_jadwalUjian: 1 },
			data: exam,
		});
		expect(prismaMock.jadwalUjian.create).not.toHaveBeenCalled();
	});
});

describe("createExamSchedules()", () => {
	const rows = [
		{ kode_mk: "IF101", id_ruangan: "1", tanggal: "2026-12-20", jam_mulai: "08:00", jam_selesai: "10:00", nidnDosenPengawas: "0000000001" },
		{ kode_mk: "IF102", id_ruangan: "2", tanggal: "2026-12-20", jam_mulai: "08:00", jam_selesai: "10:00", nidnDosenPengawas: "0000000002" },
	];

	it("should save every row and convert id_ruangan and tanggal", async () => {
		prismaMock.jadwalUjian.findFirst.mockResolvedValue(null);
		prismaMock.jadwalUjian.create.mockImplementation(async ({ data }: any) => data);

		const result = await createExamSchedules(rows);

		expect(result).toHaveLength(2);
		expect(prismaMock.jadwalUjian.create.mock.calls[0]![0].data).toEqual({
			...rows[0],
			id_ruangan: 1,
			tanggal: new Date("2026-12-20T00:00:00Z"),
		});
	});

	it("should return the row numbers that conflict", async () => {
		prismaMock.jadwalUjian.findFirst
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce({ id_jadwalUjian: 1 });
		prismaMock.jadwalUjian.create.mockImplementation(async ({ data }: any) => data);

		const result = await createExamSchedules(rows);

		expect(result).toEqual([3]);
		const sql = prismaMock.$executeRaw.mock.calls.map((c: any) => c[0].join(""));
		expect(sql).toContain("ROLLBACK TO SAVEPOINT exam_file_import");
	});

	it("should rethrow errors that are not import errors", async () => {
		prismaMock.$transaction.mockImplementationOnce(async () => {
			throw new Error("DB down");
		});

		await expect(createExamSchedules(rows)).rejects.toThrow("DB down");
	});
});

describe("deleteGroupSchedule()", () => {
	it("should return null when the group has no schedule (P2025)", async () => {
		prismaMock.jadwalPresentasi.delete.mockRejectedValue(
			new Prisma.PrismaClientKnownRequestError("Not found", { code: "P2025", clientVersion: "7" }),
		);

		expect(await deleteGroupSchedule(1)).toBeNull();
	});

	it("should rethrow other errors", async () => {
		prismaMock.jadwalPresentasi.delete.mockRejectedValue(new Error("DB down"));

		await expect(deleteGroupSchedule(1)).rejects.toThrow("DB down");
	});
});