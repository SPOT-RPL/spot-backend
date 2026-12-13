import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { StatusPengguna } from "../../generated/prisma/enums.ts";
import { prismaMock } from "../context.ts";
const { updateStudent } = await import("../../src/services/student.ts");

// ==========================================
// Mocks
// ==========================================

beforeEach(() => {
	prismaMock.pengambilanMatakuliah.deleteMany.mockReset();
	prismaMock.student.update.mockReset();
});

describe("updateStudent()", () => {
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

		const result = await updateStudent(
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

		const result = await updateStudent(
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

		await expect(
			updateStudent(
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
