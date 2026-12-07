import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { Role, StatusPengguna } from "../../generated/prisma/client";

const prismaMock = {
	pengguna: {
		create: mock()
	},
	lecturer: {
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

const { getLecturer,
	isLecturerManages,
	createLecturer
} = await import("../../src/services/lecturer");

beforeEach(() => {
	prismaMock.lecturer.findUnique.mockReset();
	prismaMock.lecturer.findFirst.mockReset();
	prismaMock.lecturer.create.mockReset();
	prismaMock.tugasBesar.findFirst.mockReset();
	createUserMock.mockReset();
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

		createUserMock.mockResolvedValue(user);
		prismaMock.pengguna.create.mockResolvedValue(user);
		prismaMock.lecturer.create.mockResolvedValue(lecturer);

		const result = await createLecturer({
			nidn: "0000000001",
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

		expect(generatedPassword).toMatch(/^0000000001.{4}$/);
		expect(role).toBe("Lecturer");

		// Ensure student creation
		expect(prismaMock.lecturer.create).toHaveBeenCalledWith({
			data: {
				nidn: "0000000001",
				UUID: "b106bf27-0dd7-4005-96b5-29937fa78fe6",
			},
		});

		// Verify result
		expect(result).toEqual({
			...lecturer,
			...user,
			password: generatedPassword,
		});
	})
})
