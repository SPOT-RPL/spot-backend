import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { StatusPengguna } from "../../generated/prisma/enums.ts";

// ==========================================
// Mocks
// ==========================================

const prismaMock = {
	pengambilanMatakuliah: {
		deleteMany: mock(),
	},
	student: {
		update: mock(),
	},
	pengguna: {
		create: mock(),
	},
};

const bcryptMock = {
	hash: mock(),
};

mock.module("../../src/lib/prisma.ts", () => ({
	default: prismaMock,
}));

mock.module("bcrypt", () => ({
	default: bcryptMock,
}));

const {
	editStudent,
} = await import("../../src/services/admin.ts");

beforeEach(() => {
	prismaMock.pengambilanMatakuliah.deleteMany.mockReset();
	prismaMock.student.update.mockReset();
	prismaMock.pengguna.create.mockReset();
	bcryptMock.hash.mockReset();
});

describe("editStudent()", () => {
	const namaLengkap = "John Smith";
	const npmBaru = "6182401001";
	const npmLama = "6182401002";
	const email = "john@example.com";
	const status = "Aktif" as StatusPengguna;
	const idKelasDihapus = [1, 2, 3];

	it("should delete selected enrollments and update student data", async () => {
		const deleted = { count: 2 };

		const updatedStudent = {
			npm: npmBaru,
			UUID: "test",
			pengguna: {
				nama_lengkap: namaLengkap,
				email,
				status,
			},
		};

		prismaMock.pengambilanMatakuliah.deleteMany.mockResolvedValue(
			deleted,
		);

		prismaMock.student.update.mockResolvedValue(
			updatedStudent,
		);

		const result = await editStudent(
			namaLengkap,
			npmBaru,
			npmLama,
			email,
			status,
			idKelasDihapus,
		);

		expect(
			prismaMock.pengambilanMatakuliah.deleteMany,
		).toHaveBeenCalledWith({
			where: {
				npm_mahasiswa: npmLama,
				id_kelas: {
					in: idKelasDihapus,
				},
			},
		});

		expect(prismaMock.student.update).toHaveBeenCalledWith({
			where: {
				npm: npmLama,
			},
			data: {
				npm: npmBaru,
				pengguna: {
					update: {
						nama_lengkap: namaLengkap,
						email,
						status,
					},
				},
			},
		});

		expect(result).toEqual({
			data: updatedStudent,
			deleted,
		});
	});

	it("should handle an empty list of classes to delete", async () => {
		prismaMock.pengambilanMatakuliah.deleteMany.mockResolvedValue({
			count: 0,
		});

		prismaMock.student.update.mockResolvedValue({
			npm: npmBaru,
		});

		const result = await editStudent(
			namaLengkap,
			npmBaru,
			npmLama,
			email,
			status,
			[],
		);

		expect(
			prismaMock.pengambilanMatakuliah.deleteMany,
		).toHaveBeenCalledWith({
			where: {
				npm_mahasiswa: npmLama,
				id_kelas: {
					in: [],
				},
			},
		});

		expect(result.deleted.count).toBe(0);
		expect(prismaMock.student.update).toHaveBeenCalledTimes(1);
	});

	it("should not update student if deleting enrollments fails", async () => {
		prismaMock.pengambilanMatakuliah.deleteMany.mockRejectedValue(
			new Error("Deletion failed"),
		);

		expect(
			editStudent(
				namaLengkap,
				npmBaru,
				npmLama,
				email,
				status,
				idKelasDihapus,
			),
		).rejects.toThrow("Deletion failed");

		expect(prismaMock.student.update).not.toHaveBeenCalled();
	});
});
