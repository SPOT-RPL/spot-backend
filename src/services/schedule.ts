import type { PrismaClient } from "@prisma/client/extension";
import { Prisma, type jadwalUjian } from "../../generated/prisma/client";
import type { TransactionClient } from "../../generated/prisma/internal/prismaNamespace";
import prisma from "../lib/prisma";

export async function getPresentationSchedule() {
	const data = await prisma.jadwalPresentasi.findMany({
		select: {
			tanggal: true,
			jam_mulai: true,
			jam_selesai: true,
			kelompok: {
				select: {
					tugasBesar: {
						select: {
							status_pendaftaran: true,
							status_tugas_besar:true,
							kelas: {
								select: {
									nama_kelas: true,
									matakuliah: {
										select: {
											nama_mk: true,
										},
									},
									dosen: {
										select: {
											pengguna: {
												select: {
													nama_lengkap: true,
												},
											},
										},
									},
								},
							},
						},
					},
				},
			},
		},
		orderBy: {
			tanggal: "asc",
		},
		take: 4,
	});

	return data;
}

export async function getWeeklyPresentations(nidn: string) {
	const monday = new Date(
		new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }),
	);
	monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));

	const nextMonday = new Date(monday);
	nextMonday.setUTCDate(monday.getUTCDate() + 7);

	return await prisma.jadwalPresentasi.findMany({
		where: {
			tanggal: {
				gte: monday,
				lt: nextMonday,
			},
			kelompok: {
				tugasBesar: {
					kelas: { nidn: nidn },
				},
			},
		},
		select: {
			id_jadwal: true,
			tanggal: true,
			jam_mulai: true,
			jam_selesai: true,
			kelompok: {
				select: {
					id_kelompok: true,
					tugasBesar: {
						select: {
							kelas: {
								select: {
									matakuliah: {
										select: {
											nama_mk: true,
										},
									},
								},
							},
						},
					},
				},
			},
		},
		orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }],
		take: 4,
	});
}

export async function getLecturerTeachingSchedule(nidn: string) {
	return await prisma.jadwalKuliah.findMany({
		where: {
			kelas: { nidn: nidn },
		},
		select: {
			id_jadwalKuliah: true,
			hari: true,
			jam_mulai: true,
			jam_akhir: true,
			ruangan: true,
			kelas: {
				select: {
					nama_kelas: true,
					matakuliah: {
						select: {
							nama_mk: true,
						},
					},
					dosen: {
						select: {
							pengguna: {
								select: {
									nama_lengkap: true,
								},
							},
						},
					},
				},
			},
		},
	});
}

export async function checkScheduleConflict(
	nidn: string,
	groupId: number,
	tanggal: string,
	jamMulai: string,
	jamSelesai: string,
) {
	const kelompok = await prisma.kelompok.findFirst({
		where: {
			id_kelompok: groupId,
			tugasBesar: {
				kelas: { nidn: nidn },
			},
		},
		select: {
			anggotaKelompok: {
				select: {
					npm_mahasiswa: true,
				},
			},
		},
	});

	if (!kelompok) return null;

	const npmAnggota = kelompok.anggotaKelompok.map(
		(anggota) => anggota.npm_mahasiswa,
	);

	const konflik = await prisma.jadwalPresentasi.findFirst({
		where: {
			tanggal: new Date(`${tanggal}T00:00:00.000Z`),
			jam_mulai: {
				lt: jamSelesai,
			},
			jam_selesai: {
				gt: jamMulai,
			},
			id_kelompok: {
				not: groupId,
			},
			kelompok: {
				anggotaKelompok: {
					some: {
						npm_mahasiswa: { in: npmAnggota },
					},
				},
			},
		},
		select: {
			id_kelompok: true,
			jam_mulai: true,
			jam_selesai: true,
		},
	});

	return {
		bentrok: konflik !== null,
		konflik: konflik,
	};
}

export async function saveGroupSchedule(
	nidn: string,
	groupId: number,
	tanggal: string,
	jamMulai: string,
	jamSelesai: string,
	idRuangan: number,
) {
	const checking = await checkScheduleConflict(
		nidn,
		groupId,
		tanggal,
		jamMulai,
		jamSelesai,
	);

	if (!checking) return null;

	if (checking.bentrok) {
		return { bentrok: true, konflik: checking.konflik };
	}

	const data = {
		tanggal: new Date(`${tanggal}T00:00:00.000Z`),
		jam_mulai: jamMulai,
		jam_selesai: jamSelesai,
		id_ruangan: idRuangan,
	};

	const jadwalLama = await prisma.jadwalPresentasi.findFirst({
		where: { id_kelompok: groupId },
	});

	if (jadwalLama) {
		return await prisma.jadwalPresentasi.update({
			where: { id_jadwal: jadwalLama.id_jadwal },
			data: data,
		});
	}

	return await prisma.jadwalPresentasi.create({
		data: {
			...data,
			id_kelompok: groupId,
		},
	});
}

export async function getGroupSchedule(groupId: number) {
	return (
		await prisma.anggotaKelompok.findMany({
			where: {
				id_kelompok: groupId,
			},
			include: {
				mahasiswa: {
					include: {
						pengguna: true,
						pengambilanMatakuliah: {
							include: {
								kelas: {
									include: {
										jadwalKuliah: {
											include: {
												ruangan: true,
											},
										},
										matakuliah: {
											include: {
												jadwalUjian: {
													include: {
														ruangan: true,
													},
												},
											},
										},
									},
								},
							},
						},
						anggotaKelompok: {
							include: {
								kelompok: {
									include: {
										jadwalPresentasi: {
											include: {
												ruangan: true,
											},
										},
										tugasBesar: {
											include: {
												kelas: {
													include: {
														matakuliah: true,
													},
												},
											},
										},
									},
								},
							},
						},
					},
				},
			},
		})
	).map((d) => ({
		name: d.mahasiswa.pengguna.nama_lengkap,
		courseSchedules: d.mahasiswa.pengambilanMatakuliah.map((m) =>
			m.kelas.jadwalKuliah.map((j) => {
				const { ruangan, ...rest } = j;
				return {
					namaKelas: m.kelas.nama_kelas,
					kodeMK: m.kelas.matakuliah.kode_mk,
					namaMK: m.kelas.matakuliah.nama_mk,
					namaRuangan: ruangan.nama_ruangan,
					...rest,
				};
			}),
		),
		examSchedules: d.mahasiswa.pengambilanMatakuliah.map((m) =>
			m.kelas.matakuliah.jadwalUjian.map((j) => {
				const { ruangan, ...rest } = j;
				return {
					namaKelas: m.kelas.nama_kelas,
					kodeMK: m.kelas.matakuliah.kode_mk,
					namaMK: m.kelas.matakuliah.nama_mk,
					namaRuangan: ruangan.nama_ruangan,
					...rest,
				};
			}),
		),
		presentationSchedules: d.mahasiswa.anggotaKelompok
			.filter((k) => {
				return k.kelompok.jadwalPresentasi !== null;
			})
			.map((k) => {
				const { ruangan, ...rest } = k.kelompok.jadwalPresentasi!;
				return {
					namaKelas: k.kelompok.tugasBesar.kelas.nama_kelas,
					kodeMK: k.kelompok.tugasBesar.kelas.matakuliah.kode_mk,
					namaMK: k.kelompok.tugasBesar.kelas.matakuliah.nama_mk,
					namaRuangan: ruangan.nama_ruangan,
					...rest,
				};
			}),
	}));
}

export async function getLecturerExamSchedule(nidn: string) {
	return await prisma.jadwalUjian.findMany({
		where: {
			nidnDosenPengawas: nidn,
		},
		select: {
			id_jadwalUjian: true,
			tanggal: true,
			jam_mulai: true,
			jam_selesai: true,
			matakuliah: {
				select: {
					nama_mk: true,
					kelas: {
						where: { nidn: nidn },
						select: {
							nama_kelas: true,
						},
					},
				},
			},
			ruangan: {
				select: {
					nama_ruangan: true,
				},
			},lecturerReport : {
				where : {nidn : nidn},
				select : {
					id_report : true,
					statusLaporan : true,
				}
			}
		},
		orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }],
	});
}

export async function getStudentClassSchedule(npm: string) {
	return await prisma.pengambilanMatakuliah.findMany({
		where: {
			npm_mahasiswa: npm,
		},
		select: {
			kelas: {
				select: {
					matakuliah: true,
					nama_kelas: true,
					dosen: {
						select: {
							pengguna: {
								select: {
									nama_lengkap: true,
								},
							},
						},
					},
					jadwalKuliah: true,
				},
			},
		},
	});
}

export async function getStudentExamSchedule(npm: string) {
	return await prisma.pengambilanMatakuliah.findMany({
		where: {
			npm_mahasiswa: npm,
		},
		select: {
			kelas: {
				select: {
					nama_kelas: true,
					matakuliah: {
						select: {
							nama_mk: true,
							jadwalUjian: {
								include: {
									ruangan: true,
								},
							},
						},
					},
				},
			},
		},
	});
}

export async function getStudentPresentationSchedule(npm: string) {
	return await prisma.jadwalPresentasi.findMany({
		where: {
			kelompok: {
				anggotaKelompok: {
					some: {
						npm_mahasiswa: npm,
					},
				},
			},
		},
		select: {
			tanggal: true,
			jam_mulai: true,
			jam_selesai: true,
			kelompok: {
				select: {
					id_tubes: true,
					id_kelompok:true,
					tugasBesar: {
						select: {
							pendaftaran_akhir: true,
							status_tugas_besar:true,
							status_pendaftaran: true,
							kelas: {
								select: {
									nama_kelas: true,
									matakuliah: {
										select: {
											nama_mk: true,
										},
									},
									dosen: {
										select: {
											pengguna: {
												select: {
													nama_lengkap: true,
												},
											},
										},
									},
								},
							},
						},
					},
				},
			},
			ruangan: {
				select: {
					nama_ruangan: true,
				},
			},
		},
		orderBy: {
			tanggal: "asc",
		},
	});
}

export async function deleteExamSchedule(examId: number) {
	const data = await prisma.jadwalUjian.delete({
		where: { id_jadwalUjian: examId },
	});
	return data;
}

type CreateExamScheduleInput = {
	kode_mk: string;
	id_ruangan: number;
	tanggal: Date;
	jam_mulai: string;
	jam_selesai: string;
	nidnDosenPengawas: string;
};

async function saveExamSchedule(
	input: CreateExamScheduleInput,
	examId?: number,
) {
	return prisma.$transaction(
		async (tx) => {
			if (examId !== undefined) {
				const existing = await tx.jadwalUjian.findUnique({
					where: { id_jadwalUjian: examId },
					select: { id_jadwalUjian: true },
				});

				if (!existing) return { status: "not_found" } as const;
			}

			const conflict = await tx.jadwalUjian.findFirst({
				where: {
					...(examId === undefined ? {} : { id_jadwalUjian: { not: examId } }),
					tanggal: input.tanggal,
					jam_mulai: { lt: input.jam_selesai },
					jam_selesai: { gt: input.jam_mulai },
					OR: [
						{ id_ruangan: input.id_ruangan },
						{ nidnDosenPengawas: input.nidnDosenPengawas },
					],
				},
				select: { id_jadwalUjian: true },
			});

			if (conflict) return { status: "conflict" } as const;

			const data =
				examId === undefined
					? await tx.jadwalUjian.create({ data: input })
					: await tx.jadwalUjian.update({
							where: { id_jadwalUjian: examId },
							data: input,
						});

			return { status: "saved", data } as const;
		},
		{ isolationLevel: "Serializable", timeout: 10000 },
	);
}

export async function createExamSchedule(
	input: CreateExamScheduleInput,
	tx?: TransactionClient,
) {
	const createFunc = async (tx: TransactionClient | PrismaClient) => {
		const conflict = await tx.jadwalUjian.findFirst({
			where: {
				tanggal: input.tanggal,
				jam_mulai: { lt: input.jam_selesai },
				jam_selesai: { gt: input.jam_mulai },
				OR: [
					{ id_ruangan: input.id_ruangan },
					{ nidnDosenPengawas: input.nidnDosenPengawas },
				],
			},
			select: { id_jadwalUjian: true },
		});

		if (conflict) return { status: "conflict" } as const;

		const data = await tx.jadwalUjian.create({ data: input });
		return { status: "saved", data } as const;
	};

	return tx
		? createFunc(tx)
		: prisma.$transaction(createFunc, { isolationLevel: "Serializable", timeout: 10000 });
}

export type ExamScheduleImportInput = {
	kode_mk: string;
	id_ruangan: string;
	tanggal: string;
	jam_mulai: string;
	jam_selesai: string;
	nidnDosenPengawas: string;
};

export type ExamScheduleCreateReturn = jadwalUjian;

export class ExamScheduleImportError extends Error {
	public failures: number[];

	constructor(failures: number[]) {
		super("Exam schedule import failed");
		this.name = "ExamScheduleImportError";
		this.failures = failures;
	}
}

export async function createExamSchedules(
	data: ExamScheduleImportInput[],
): Promise<ExamScheduleCreateReturn[] | number[]> {
	try {
		return await prisma.$transaction(
			async (tx) => {
				const failures: number[] = [];
				const exams: ExamScheduleCreateReturn[] = [];

				let i = 2;
				for (const d of data) {
					try {
						await tx.$executeRaw`SAVEPOINT exam_file_import`;

						const result = await createExamSchedule(
							{
								kode_mk: d.kode_mk,
								id_ruangan: Number(d.id_ruangan),
								tanggal: new Date(`${d.tanggal}T00:00:00Z`),
								jam_mulai: d.jam_mulai,
								jam_selesai: d.jam_selesai,
								nidnDosenPengawas: d.nidnDosenPengawas,
							},
							tx,
						);

						if (result.status !== "saved") {
							throw new Error("Schedule conflict");
						}

						exams.push(result.data);
						await tx.$executeRaw`RELEASE SAVEPOINT exam_file_import`;
					} catch (error) {
						failures.push(i);
						await tx.$executeRaw`ROLLBACK TO SAVEPOINT exam_file_import`;
						await tx.$executeRaw`RELEASE SAVEPOINT exam_file_import`;
					}
					i++;
				}

				if (failures.length !== 0) {
					throw new ExamScheduleImportError(failures);
				}

				return exams;
			},
			{ timeout: 30000 },
		);
	} catch (error) {
		if (error instanceof ExamScheduleImportError) {
			return error.failures;
		}
		throw error;
	}
}

export function updateExamSchedule(
	examId: number,
	input: CreateExamScheduleInput,
) {
	return saveExamSchedule(input, examId);
}

export async function getAllExamSchedule() {
	return prisma.jadwalUjian.findMany({
		include: {
			matakuliah: true,
			ruangan: true,
		},
	});
}

export async function getExamSchedule(examId: number) {
	return prisma.jadwalUjian.findUnique({
		where: { id_jadwalUjian: examId },
		include: { matakuliah: true, ruangan: true },
	});
}

export async function deleteGroupSchedule(groupId: number) {
	try {
		return await prisma.jadwalPresentasi.delete({
			where: {
				id_kelompok: groupId,
			},
		});
	} catch (error) {
		if (
			error instanceof Prisma.PrismaClientKnownRequestError &&
			error.code === "P2025"
		) {
			return null;
		}

		throw error;
	}
}
