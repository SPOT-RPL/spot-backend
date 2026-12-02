import prisma from "../lib/prisma";
import { randomInt } from "node:crypto";
import { createUser } from "./user";
import type { Lecturer } from "../../generated/prisma/client";

export type LecturerFilter = {
	nidn?: string,
	email?: string,
	UUID?: string
}

export async function getLecturer(userUUID: string): Promise<Lecturer | null>;
export async function getLecturer(filter: LecturerFilter): Promise<Lecturer | null>;
export async function getLecturer(input: string | LecturerFilter): Promise<Lecturer | null> {
	if (typeof input === "string") {
		const userUUID = input;
		return await prisma.lecturer.findUnique({
			where: {
				UUID: userUUID
			}
		});
	}

	const filter = input;
	const compiledFilter = Object.entries(filter).map(([key, value]) => ({
		[key]: value
	}));

	return await prisma.lecturer.findFirst({
		where: {
			OR: compiledFilter
		}
	});
}

export async function isLecturerManages(nidn: string, projectId: number) {
	const project = await prisma.tugasBesar.findFirst({
		where: {
			id_tubes: projectId,
			kelas: {
				nidn: nidn
			}
		},
		select: {
			id_tubes: true
		}
	});

	return project !== null;
}

export type LecturerCreateInput = {
	nidn: string,
	email: string,
	fullName: string
}
export async function createLecturer(data: LecturerCreateInput) {
	const { nidn, email, fullName } = data;

	const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
	const generatedSuffix = Array.from({ length: 4 }, () => chars[randomInt(chars.length)]).join("");
	const generatedPassword = `${nidn}${generatedSuffix}`;

	const user = await createUser({ email, nama_lengkap: fullName }, generatedPassword, "Lecturer");

	const lecturer = await prisma.lecturer.create({
		data: {
			nidn,
			UUID: user.UUID
		}
	});

	user.password = generatedPassword;

	return {
		...lecturer,
		...user
	};
}

export async function getLecturerStatistics(nidn: string) {
    const today = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }));

    const [courses, projects, jadwal] = await Promise.all([
        prisma.matakuliah.count({
            where: {
                kelas: {
                    some: { nidn: nidn }
                }
            }
        }),

        prisma.tugasBesar.count({
            where: {
                kelas: { nidn: nidn }
            }
        }),

        prisma.jadwalPresentasi.count({
            where: {
                tanggal: { gte: today },
                kelompok: {
                    tugasBesar: {
                        kelas: { nidn: nidn }
                    }
                }
            }
        })
    ]);

    return { courses, projects, jadwal };
}
