import type { AktivitasCreateInput } from "../../generated/prisma/models";
import prisma from "../lib/prisma"

export const createActivity = async (data: AktivitasCreateInput) => {
	return await prisma.aktivitas.create({ data });
}

export async function getStudentsActivities(npm: string) {
	return await prisma.aktivitas.findMany({
		where: {
			pengguna:{
				is: {
					mahasiswa: {
						is: { npm },
					},
				},
			}
		},
		select: {
			id_aktivitas: true,
			jenis_aktivitas: true,
			detail: true,
			waktu: true,
		},
		orderBy: {
			waktu: "desc",
		},
	})
}
