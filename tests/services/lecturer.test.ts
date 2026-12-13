import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { Role, StatusPengguna } from "../../generated/prisma/client";
import { prismaMock } from "../context";

const { getLecturer,
	isLecturerManages,
	createLecturer,
	createLecturers,
	getLecturerStatistics,
	isSupervisorBusy
} = await import("../../src/services/lecturer");

beforeEach(() => {
	prismaMock.lecturer.findUnique.mockReset();
	prismaMock.lecturer.findFirst.mockReset();
	prismaMock.lecturer.create.mockReset();
	
	prismaMock.lecturerReport.findUnique.mockReset();
	prismaMock.lecturerReport.update.mockReset();

	prismaMock.tugasBesar.findFirst.mockReset();
	prismaMock.tugasBesar.count.mockReset();

	prismaMock.pengguna.create.mockReset();

	prismaMock.matakuliah.count.mockReset();

	prismaMock.jadwalPresentasi.count.mockReset();

	prismaMock.jadwalUjian.findFirst.mockReset();
	prismaMock.jadwalUjian.update.mockReset();

	prismaMock.$transaction.mockClear();
	prismaMock.$executeRaw.mockClear();
});

describe("getLecturer()", () => {
	it("should find a lecturer by a UUID", async () => {
		const lecturer = {
			nidn: "0000000001",
			UUID: "87516137-7714-46aa-a6ef-0d1fe06cbe3f",
		};

		prismaMock.lecturer.findUnique.mockResolvedValue(lecturer);
		prismaMock.lecturer.findFirst.mockResolvedValue(lecturer);

		const result = await getLecturer("87516137-7714-46aa-a6ef-0d1fe06cbe3f");

		expect(result).toEqual(lecturer);
		expect(prismaMock.lecturer.findUnique).toHaveBeenCalledWith({
			where: {
				UUID: "87516137-7714-46aa-a6ef-0d1fe06cbe3f",
			},
		});
	});

	it("should find a lecturer by a filter (nidn or UUID)", async () => {
		const lecturer = {
			nidn: "0000000001",
			UUID: "87516137-7714-46aa-a6ef-0d1fe06cbe3f",
		};

		prismaMock.lecturer.findUnique.mockResolvedValue(lecturer);
		prismaMock.lecturer.findFirst.mockResolvedValue(lecturer);

		const result = await getLecturer({ nidn: "0000000001", UUID: "87516137-7714-46aa-a6ef-0d1fe06cbe3f" });

		expect(result).toEqual(lecturer);
		expect(prismaMock.lecturer.findFirst).toHaveBeenCalledWith({
			where: {
				OR: [
					{
						nidn: "0000000001",
					},
					{
						UUID: "87516137-7714-46aa-a6ef-0d1fe06cbe3f"
					}
				]
			},
		});
	});

	it("should return null when student does not exist", async () => {
		prismaMock.lecturer.findUnique.mockResolvedValue(null);

		const result = await getLecturer("00000000-0000-0000-0000-000000000000");

		expect(result).toBeNull();
	});
});

describe("isLecturerManages()", () => {
	it("should return true if the student is enrolled in the project", async () => {
		const project = { id_tubes: 1 }
		prismaMock.tugasBesar.findFirst.mockResolvedValue(project);

		const result = await isLecturerManages("0000000001", 1);

		expect(result).toEqual(true);
	});

	it("should return false if the student is not enrolled in the project", async () => {
		prismaMock.tugasBesar.findFirst.mockResolvedValue(null);

		const result = await isLecturerManages("0000000001", 1);

		expect(result).toEqual(false);
	});
})

describe("createLecturer()", () => {
	it("should create a user and an associated lecturer", async () => {
		const user = {
			UUID: "b106bf27-0dd7-4005-96b5-29937fa78fe6",
			email: "johnsmith@example.com",
			password: "john",
			nama_lengkap: "John Smith",
			status: "Aktif" as StatusPengguna,
			timestamp: new Date(),
			role: "Lecturer" as Role
		};

		const lecturer = {
			nidn: "0000000001",
			UUID: user.UUID
		}

		prismaMock.pengguna.create.mockResolvedValue(user);
		prismaMock.lecturer.create.mockResolvedValue(lecturer);

		const result = await createLecturer({
			nidn: "0000000001",
			email: "johnsmith@example.com",
			fullName: "John Smith"
		});

		// Ensure user creation
		expect(prismaMock.pengguna.create).toHaveBeenCalledTimes(1);
        expect(prismaMock.pengguna.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                email: user.email,
                nama_lengkap: user.nama_lengkap,
                role: user.role,
            }),
        });

		// Ensure student creation
		expect(prismaMock.lecturer.create).toHaveBeenCalledWith({
			data: {
				nidn: "0000000001",
				UUID: "b106bf27-0dd7-4005-96b5-29937fa78fe6",
			},
		});

		 expect(result.password).toMatch(/^0000000001.{4}$/);
        expect(prismaMock.lecturer.create).toHaveBeenCalledWith({
            data: { nidn: lecturer.nidn, UUID: user.UUID },
        });
        expect(result).toEqual({ ...lecturer, ...user, password: result.password });
    });
});

describe("createLecturer() with tx", () => {
	it("should use the given tx and not open a new transaction", async () => {
		prismaMock.pengguna.create.mockResolvedValue({ UUID: "u1", password: "hash" });
		prismaMock.lecturer.create.mockResolvedValue({ nidn: "0000000001", UUID: "u1" });

		const result = await createLecturer(
			{ nidn: "0000000001", email: "john@example.com", fullName: "John Smith" },
			prismaMock as any,
		);

		expect(prismaMock.$transaction).not.toHaveBeenCalled();
		expect(result.password).toMatch(/^0000000001.{4}$/);
	});
});

describe("createLecturers()", () => {
	const rows = [
		{ nidn: "0000000001", email: "a@example.com", fullName: "A" },
		{ nidn: "0000000002", email: "b@example.com", fullName: "B" },
	];

	it("should return all created lecturers when every row is valid", async () => {
		prismaMock.pengguna.create.mockImplementation(async ({ data }: any) => ({
			UUID: data.email,
			...data,
		}));
		prismaMock.lecturer.create.mockImplementation(async ({ data }: any) => data);

		const result = await createLecturers(rows);

		expect(result).toHaveLength(2);
		expect((result as any[])[1].nidn).toBe("0000000002");
	});

	it("should return the failed row numbers and roll back that row", async () => {
		prismaMock.pengguna.create
			.mockResolvedValueOnce({ UUID: "u1", email: "a@example.com" })
			.mockRejectedValueOnce(new Error("Unique constraint failed"));
		prismaMock.lecturer.create.mockImplementation(async ({ data }: any) => data);

		const result = await createLecturers(rows);

		expect(result).toEqual([3]);
		const sql = prismaMock.$executeRaw.mock.calls.map((c: any) => c[0].join(""));
		expect(sql).toContain("ROLLBACK TO SAVEPOINT lecturer_file_import");
	});

	it("should rethrow errors that are not import errors", async () => {
		prismaMock.$transaction.mockImplementationOnce(async () => {
			throw new Error("DB down");
		});

		await expect(createLecturers(rows)).rejects.toThrow("DB down");
	});
});

describe("isSupervisorBusy()", () => {
	const exam = {
		id_jadwalUjian: 10,
		tanggal: new Date("2026-12-20"),
		jam_mulai: "08:00",
		jam_selesai: "10:00",
	};

	it("should return true when another exam overlaps", async () => {
		prismaMock.jadwalUjian.findFirst.mockResolvedValue({ id_jadwalUjian: 11 });

		expect(await isSupervisorBusy("0000000002", exam)).toBe(true);
	});

	it("should return false when the lecturer is free", async () => {
		prismaMock.jadwalUjian.findFirst.mockResolvedValue(null);

		expect(await isSupervisorBusy("0000000002", exam)).toBe(false);
	});
});

describe("getLecturerStatistics()", () => {
	it("should return the 3 counts for the lecturer", async () => {
		prismaMock.matakuliah.count.mockResolvedValue(2);
		prismaMock.tugasBesar.count.mockResolvedValue(3);
		prismaMock.jadwalPresentasi.count.mockResolvedValue(4);

		const result = await getLecturerStatistics("0000000001");

		expect(result).toEqual({ courses: 2, projects: 3, jadwal: 4 });
		expect(prismaMock.jadwalPresentasi.count).toHaveBeenCalledWith({
			where: {
				kelompok: {
					tugasBesar: {
						kelas: { nidn: "0000000001" },
						status_tugas_besar: { in: ["Penjadwalan", "Presentasi"] },
					},
				},
			},
		});
	});
});
