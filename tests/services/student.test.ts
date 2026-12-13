import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { Role, StatusPengguna } from "../../generated/prisma/client";
import { prismaMock } from "../context";


const { getStudent,
	isStudentEnrolled,
	createStudent,
	createStudents,
} = await import("../../src/services/student.ts");

beforeEach(() => {
	prismaMock.student.findUnique.mockReset();
	prismaMock.student.findFirst.mockReset();
	prismaMock.student.create.mockReset();
	prismaMock.tugasBesar.findFirst.mockReset();
	prismaMock.pengguna.create.mockReset();
	prismaMock.$transaction.mockClear();
	prismaMock.$executeRaw.mockClear();
});

describe("getStudent()", () => {
	it("should find a student by a UUID", async () => {
		const student = {
			npm: "6182401001",
			UUID: "87516137-7714-46aa-a6ef-0d1fe06cbe3f",
		};

		prismaMock.student.findUnique.mockResolvedValue(student);
		prismaMock.student.findFirst.mockResolvedValue(student);

		const result = await getStudent("87516137-7714-46aa-a6ef-0d1fe06cbe3f");

		expect(result).toEqual(student);
		expect(prismaMock.student.findUnique).toHaveBeenCalledWith({
			where: {
				UUID: "87516137-7714-46aa-a6ef-0d1fe06cbe3f",
			},
		});
	});

	it("should find a student by a filter (npm or UUID)", async () => {
		const student = {
			npm: "6182401001",
			UUID: "87516137-7714-46aa-a6ef-0d1fe06cbe3f",
		};

		prismaMock.student.findUnique.mockResolvedValue(student);
		prismaMock.student.findFirst.mockResolvedValue(student);

		const result = await getStudent({ npm: "6182401001", UUID: "87516137-7714-46aa-a6ef-0d1fe06cbe3f" });

		expect(result).toEqual(student);
		expect(prismaMock.student.findFirst).toHaveBeenCalledWith({
			where: {
				OR: [
					{
						npm: "6182401001",
					},
					{
						UUID: "87516137-7714-46aa-a6ef-0d1fe06cbe3f"
					}
				]
			},
		});
	});

	it("should return null when student does not exist", async () => {
		prismaMock.student.findUnique.mockResolvedValue(null);

		const result = await getStudent("00000000-0000-0000-0000-000000000000");

		expect(result).toBeNull();
	});
});

describe("isStudentEnrolled()", () => {
	it("should return true if the student is enrolled in the project", async () => {
		const project = { id_tubes: 1 }
		prismaMock.tugasBesar.findFirst.mockResolvedValue(project);

		const result = await isStudentEnrolled("6182401001", 1);

		expect(result).toEqual(true);
	});

	it("should return false if the student is not enrolled in the project", async () => {
		prismaMock.tugasBesar.findFirst.mockResolvedValue(null);

		const result = await isStudentEnrolled("6182401001", 1);

		expect(result).toEqual(false);
	});
})

describe("createStudent()", () => {
	it("should create a user and an associated student", async () => {
		const user = {
			UUID: "b106bf27-0dd7-4005-96b5-29937fa78fe6",
			email: "johnsmith@example.com",
			password: "john",
			nama_lengkap: "John Smith",
			status: "Aktif" as StatusPengguna,
			timestamp: new Date(),
			role: "Student" as Role
		};

		const student = {
			npm: "6182401001",
			UUID: user.UUID
		}

		prismaMock.pengguna.create.mockResolvedValue(user);
		prismaMock.student.create.mockResolvedValue(student);

		const result = await createStudent({
			npm: "6182401001",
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

        expect(result.password).toMatch(/^6182401001.{4}$/);
        expect(prismaMock.student.create).toHaveBeenCalledWith({
            data: { npm: student.npm, UUID: user.UUID },
        });
        expect(result).toEqual({ ...student, ...user, password: result.password });
    });
});

describe("getStudent()", () => {
	it("should filter by email and include the name when includeName is true", async() =>{
		prismaMock.student.findFirst.mockResolvedValue(null);
		await getStudent({email : "john@example.com"}, true);

		expect(prismaMock.student.findFirst).toHaveBeenCalledWith({
			where : {
				OR : [{pengguna : {email : "john@example.com"}}],
			},
			include : {
				pengguna : {select : {nama_lengkap : true}},
			},
		});
	});
})

describe("createStudent() with tx", () => {
	it("should use the given tx and not open a new transaction", async () => {
		prismaMock.pengguna.create.mockResolvedValue({ UUID: "u1", password: "hash" });
		prismaMock.student.create.mockResolvedValue({ npm: "6182401001", UUID: "u1" });

		const result = await createStudent(
			{ npm: "6182401001", email: "john@example.com", fullName: "John Smith" },
			prismaMock as any,
		);

		expect(prismaMock.$transaction).not.toHaveBeenCalled();
		expect(result.password).not.toBe("hash");
		expect(result.password).toMatch(/^6182401001.{4}$/);
	});
});

describe("createStudents()", () => {
	const rows = [
		{ npm: "6182401001", email: "a@example.com", fullName: "A" },
		{ npm: "6182401002", email: "b@example.com", fullName: "B" },
	];

	it("should return all created students when every row is valid", async () => {
		prismaMock.pengguna.create.mockImplementation(async ({ data }: any) => ({
			UUID: data.email,
			...data,
		}));
		prismaMock.student.create.mockImplementation(async ({ data }: any) => data);

		const result = await createStudents(rows);

		expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
		expect(result).toHaveLength(2);
		expect((result as any[])[0].npm).toBe("6182401001");
		expect((result as any[])[1].npm).toBe("6182401002");
	});

	it("should return the failed row numbers and roll back that row", async () => {
		prismaMock.pengguna.create
			.mockResolvedValueOnce({ UUID: "u1", email: "a@example.com" })
			.mockRejectedValueOnce(new Error("Unique constraint failed"));
		prismaMock.student.create.mockImplementation(async ({ data }: any) => data);

		const result = await createStudents(rows);

		// row 2 = first data row in Excel, so the second student is row 3
		expect(result).toEqual([3]);

		const sql = prismaMock.$executeRaw.mock.calls.map((c: any) => c[0].join(""));
		expect(sql).toContain("ROLLBACK TO SAVEPOINT student_file_import");
	});

	it("should rethrow errors that are not import errors", async () => {
		prismaMock.$transaction.mockImplementationOnce(async () => {
			throw new Error("DB down");
		});

		await expect(createStudents(rows)).rejects.toThrow("DB down");
	});
});