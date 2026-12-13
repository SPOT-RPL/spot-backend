import prisma from "../lib/prisma";
import { randomInt } from "node:crypto";
import { createUser } from "./user";
import type { Lecturer, Pengguna, statusLaporan, StatusPengguna } from "../../generated/prisma/client";
import type { TransactionClient } from "../../generated/prisma/internal/prismaNamespace";
import type { PrismaClient } from "@prisma/client/extension";

export type LecturerFilter = {
	nidn?: string;
	email?: string;
	UUID?: string;
};

export async function getLecturer(userUUID: string): Promise<Lecturer | null>;
export async function getLecturer(
	filter: LecturerFilter,
): Promise<Lecturer | null>;
export async function getLecturer(
	input: string | LecturerFilter,
): Promise<Lecturer | null> {
	if (typeof input === "string") {
		const userUUID = input;
		return await prisma.lecturer.findUnique({
			where: {
				UUID: userUUID,
			},
		});
	}

	const filter = input;
	const compiledFilter = Object.entries(filter).map(([key, value]) => ({
		[key]: value,
	}));

	return await prisma.lecturer.findFirst({
		where: {
			OR: compiledFilter,
		},
	});
}

export async function isLecturerManages(nidn: string, projectId: number) {
	const project = await prisma.tugasBesar.findFirst({
		where: {
			id_tubes: projectId,
			kelas: {
				nidn: nidn,
			},
		},
		select: {
			id_tubes: true,
		},
	});

	return project !== null;
}

export async function generateLecturerPassword(nidn: string) {
	const chars =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
	const generatedSuffix = Array.from(
		{ length: 4 },
		() => chars[randomInt(chars.length)],
	).join("");

	return `${nidn}${generatedSuffix}`;
}

export type LecturerCreateInput = {
	nidn: string;
	email: string;
	fullName: string;
};

export type LecturerCreateReturn = Pengguna & Lecturer;

export async function createLecturer(
	data: LecturerCreateInput,
	tx?: TransactionClient,
): Promise<LecturerCreateReturn> {
	const { nidn, email, fullName } = data;

	const password = await generateLecturerPassword(nidn);

	const createFunc = async (tx: TransactionClient | PrismaClient) => {
		const user = await createUser(
			{
				email,
				password,
				fullName,
				role: "Lecturer",
			},
			tx
		);

		const lecturer = await tx.lecturer.create({
			data: {
				nidn,
				UUID: user.UUID,
			},
		});

		user.password = password;
		return { lecturer, user };
	};
	const result = await (tx ? createFunc(tx) : prisma.$transaction(createFunc));

	return {
		...result.lecturer,
		...result.user,
	};
}

export class LecturerImportError extends Error {
	public failures: number[];

	constructor(failures: number[]) {
		super("Lecturer import failed");

		this.name = "LecturerImportError";
		this.failures = failures;
	}
}

export async function createLecturers(
	data: LecturerCreateInput[],
): Promise<LecturerCreateReturn[] | number[]> {
	try {
		return await prisma.$transaction(async (tx) => {
			const failures: number[] = [];
			const lecturers: LecturerCreateReturn[] = [];

			let i = 2;
			for (const d of data) {
				try {
					await tx.$executeRaw`SAVEPOINT lecturer_file_import`;
					lecturers.push(await createLecturer(d, tx));
					await tx.$executeRaw`RELEASE SAVEPOINT lecturer_file_import`;
				} catch (error) {
					failures.push(i);
					await tx.$executeRaw`ROLLBACK TO SAVEPOINT lecturer_file_import`;
					await tx.$executeRaw`RELEASE SAVEPOINT lecturer_file_import`;
				}
				i++;
			}

			if (failures.length !== 0) {
				throw new LecturerImportError(failures);
			}

			return lecturers;
		}, { timeout: 60000 })
	} catch (error) {
		if (error instanceof LecturerImportError) {
			return error.failures;
		}

		throw error;
	}
}

export async function getLecturerStatistics(nidn: string) {
	const today = new Date(
		new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }),
	);

	const [courses, projects, jadwal] = await Promise.all([
		prisma.matakuliah.count({
			where: {
				kelas: {
					some: { nidn: nidn },
				},
			},
		}),

		prisma.tugasBesar.count({
			where: {
				kelas: { nidn: nidn },
			},
		}),

		prisma.jadwalPresentasi.count({
			where: {
				kelompok: {
					tugasBesar: {
						kelas: { nidn: nidn}, 
						status_tugas_besar : {in :["Penjadwalan", "Presentasi"]}
					},
				},
			},
		}),
	]);

	return { courses, projects, jadwal };
}

export async function getAllLecturer() {
	const data = await prisma.lecturer.findMany({
		select: {
			nidn: true,
			pengguna: {
				select: {
					nama_lengkap: true,
					email: true,
					timestamp: true,
					status: true,
				},
			},
		},
	});

	return data;
}

export async function deleteLecturer(nidn: string, UUID: string) {
	const data = await prisma.pengguna.delete({
		where: { UUID },
	});
	return data;
}

export async function lecturerDetail(nidn: string) {
	const data = await prisma.lecturer.findUnique({
		where: {
			nidn: nidn,
		},
		select: {
			nidn: true,
			pengguna: {
				select: {
					nama_lengkap: true,
					email: true,
					status: true,
				},
			},
			kelas: {
				select: {
					nama_kelas: true,
					matakuliah: {
						select: {
							nama_mk: true,
						},
					},
				},
			},
		},
	});
	return data;
}

export async function updateLecturer(
	nama_lengkap: string,
	nidnBaru: string,
	nidnLama: string,
	email: string,
	statusPengguna: StatusPengguna,
) {
	const data = await prisma.lecturer.update({
		where: {
			nidn: nidnLama,
		},
		data: {
			nidn: nidnBaru,
			pengguna: {
				update: {
					nama_lengkap: nama_lengkap,
					email: email,
					status: statusPengguna,
				},
			},
		},
	});

	return data;
}

export async function getLecturerProjects(nidn: string) {
	let data = await prisma.tugasBesar.findMany({
		where: {
			kelas: {
				nidn,
			},
		},
		include: {
			kelas: {
				include: {
					matakuliah: true,
				},
			},
		},
	});

	return await Promise.all(
		data.map(async (d) => {
			const students = await prisma.pengambilanMatakuliah.findMany({
				where: {
					id_kelas: d.id_kelas,
				},
			});

			return {
				...d,
				jumlah_mahasiswa: students.length,
			};
		}),
	);
}

export async function getLecturerClasses(nidn: string) {
	return await prisma.kelas.findMany({
		where: { nidn },
		select: {
			id_kelas: true,
			nama_kelas: true,
			matakuliah: {
				select: {
					nama_mk: true,
				},
			},
		},
	});
}

export async function createLecturerReport(input: {
	nidn: string;
	examId: number;
	nidnPengganti: string;
	description : string;
}) {
	const data = await prisma.lecturerReport.create({
		data: {
			nidn: input.nidn,
			id_jadwalUjian: input.examId,
			nidnPengganti: input.nidnPengganti,
			deskripsi : input.description,
		},
	});
	return data;
}

export async function getAllLecturerReports() {
	const data = await prisma.lecturerReport.findMany({
		include: {
			pelapor: { include: { pengguna: { select: { nama_lengkap: true } } } },
			pengganti: { include: { pengguna: { select: { nama_lengkap: true } } } },
			ujian: { include: { matakuliah: true, ruangan: true } },
		},
		orderBy: { id_report: "desc" },
	});

	return data;
}

export async function isSupervisorBusy(
	nidn: string,
	exam: { id_jadwalUjian: number; tanggal: Date; jam_mulai: string; jam_selesai: string },
	client: TransactionClient | PrismaClient = prisma,
) {
	const clash = await client.jadwalUjian.findFirst({
		where: {
			id_jadwalUjian: { not: exam.id_jadwalUjian },
			nidnDosenPengawas: nidn,
			tanggal: exam.tanggal,
			jam_mulai: { lt: exam.jam_selesai },
			jam_selesai: { gt: exam.jam_mulai },
		},
		select: { id_jadwalUjian: true },
	});

	return clash !== null;
}

export async function updateLecturerReportStatus(reportId: number, status: statusLaporan) {
	const report = await prisma.lecturerReport.findUnique({
		where: {
			id_report: reportId,
		}, include: {
			ujian: true,
		}
	});

	if (!report) return "not_found";

	if (status === "Approved") {
		if (await isSupervisorBusy(report.nidnPengganti, report.ujian)) {
			return "conflict";
		}
		await prisma.jadwalUjian.update({
			where: { id_jadwalUjian: report.id_jadwalUjian },
			data: { nidnDosenPengawas: report.nidnPengganti },
		});
	}
	await prisma.lecturerReport.update({
		where : {id_report : reportId},
		data : {statusLaporan : status},
	})

	return "updated";
}

export async function getLecturerPresentation(nidn : string){
	return await prisma.jadwalPresentasi.findMany({
		where : {
			kelompok : {
				tugasBesar : {
					kelas : {nidn : nidn},
				},
			},
		}, select : {
			id_jadwal : true,
			id_ruangan : true,
			id_kelompok : true,
			tanggal : true,
			jam_mulai : true,
			jam_selesai : true,
			timestamp : true,
			ruangan : {
				select : {
					id_ruangan : true,
					nama_ruangan : true,
				}
			},
			kelompok : {
				select : {
					id_kelompok : true,
					tugasBesar : {
						select : {
							kelas : {
								select : {
									matakuliah : {
										select : {
											kode_mk : true,
											nama_mk : true,
										},
									},
								},
							},
						},
					},
				},
			},
		},orderBy :[{tanggal : "asc"}, {jam_mulai : "asc"}],
	});
}