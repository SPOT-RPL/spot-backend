import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { Role, StatusPengguna } from "../../generated/prisma/client";
import { prismaMock } from "../context";

const { getLecturer,
	isLecturerManages,
	createLecturer
} = await import("../../src/services/lecturer");

beforeEach(() => {
	prismaMock.lecturer.findUnique.mockReset();
	prismaMock.lecturer.findFirst.mockReset();
	prismaMock.lecturer.create.mockReset();
	prismaMock.tugasBesar.findFirst.mockReset();
	prismaMock.pengguna.create.mockReset();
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
