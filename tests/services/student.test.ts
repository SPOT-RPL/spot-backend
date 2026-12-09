import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { Role, StatusPengguna } from "../../generated/prisma/client";
import { prismaMock } from "../context";


const { getStudent,
	isStudentEnrolled,
	createStudent
} = await import("../../src/services/student.ts");

beforeEach(() => {
	prismaMock.student.findUnique.mockReset();
	prismaMock.student.findFirst.mockReset();
	prismaMock.student.create.mockReset();
	prismaMock.tugasBesar.findFirst.mockReset();
	prismaMock.pengguna.create.mockReset();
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