import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { Role, StatusPengguna } from "../../generated/prisma/client";

const prismaMock = {
	pengguna: {
		create: mock()
	},
	student: {
		findUnique: mock(),
		findFirst: mock(),
		create: mock(),
	},
	tugasBesar: {
		findFirst: mock(),
	},
};

const createUserMock = mock();

mock.module("../../src/lib/prisma", () => ({
	default: prismaMock
}));

mock.module("../../src/services/user", () => ({
	createUser: createUserMock
}))

const { getStudent,
	isStudentEnrolled,
	createStudent
} = await import("../../src/services/student");

beforeEach(() => {
	prismaMock.student.findUnique.mockReset();
	prismaMock.student.findFirst.mockReset();
	prismaMock.student.create.mockReset();
	prismaMock.tugasBesar.findFirst.mockReset();
	createUserMock.mockReset();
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
			timeStamp: new Date(),
			role: "Student" as Role
		};

		const student = {
			npm: "6182401001",
			UUID: user.UUID
		}

		createUserMock.mockResolvedValue(user);
		prismaMock.pengguna.create.mockResolvedValue(user);
		prismaMock.student.create.mockResolvedValue(student);

		const result = await createStudent({
			npm: "6182401001",
			email: "johnsmith@example.com",
			fullName: "John Smith"
		});

		// Ensure user creation
		expect(createUserMock).toHaveBeenCalledOnce()

		const [data, generatedPassword, role] = createUserMock.mock.calls[0]!;

		expect(data).toEqual({
			email: "johnsmith@example.com",
			nama_lengkap: "John Smith",
		});

		expect(generatedPassword).toMatch(/^6182401001.{4}$/);
		expect(role).toBe("Student");

		// Ensure student creation
		expect(prismaMock.student.create).toHaveBeenCalledWith({
			data: {
				npm: "6182401001",
				UUID: "b106bf27-0dd7-4005-96b5-29937fa78fe6",
			},
		});

		// Verify result
		expect(result).toEqual({
			...student,
			...user,
			password: generatedPassword,
		});
	})
})
