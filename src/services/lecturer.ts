import prisma from "../lib/prisma";
import { randomInt } from "node:crypto";
import { createUser } from "./user";
import type { Lecturer, StatusPengguna } from "../../generated/prisma/client";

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

export type LecturerCreateInput = {
	nidn: string;
	email: string;
	fullName: string;
};
export async function createLecturer(data: LecturerCreateInput) {
	const { nidn, email, fullName } = data;

	const chars =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
	const generatedSuffix = Array.from(
		{ length: 4 },
		() => chars[randomInt(chars.length)],
	).join("");
	const generatedPassword = `${nidn}${generatedSuffix}`;

	const user = await createUser(
		{ email, nama_lengkap: fullName },
		generatedPassword,
		"Lecturer",
	);

	const lecturer = await prisma.lecturer.create({
		data: {
			nidn,
			UUID: user.UUID,
		},
	});

	user.password = generatedPassword;

	return {
		...lecturer,
		...user,
	};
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
				tanggal: { gte: today },
				kelompok: {
					tugasBesar: {
						kelas: { nidn: nidn },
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
		where: { UUID }
	})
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

export async function createLecturerReport(input : {nidn: string, examId: number, nidnPengganti: string}) {
	const data = await prisma.lecturerReport.create({
		data: {
			nidn: input.nidn,
			id_jadwalUjian: input.examId,
			nidnPengganti: input.nidnPengganti
		}
	});
	return data;
}

export async function getAllLecturerReports(){
	const data = await prisma.lecturerReport.findMany({
		include : {
			pelapor : { include : { pengguna : { select : { nama_lengkap : true } } } },
			pengganti : { include : { pengguna : { select : { nama_lengkap : true } } } },
			ujian : { include : { matakuliah : true, ruangan : true } },
		},
		orderBy : { id_report : "desc" },
	})
	return data;
}