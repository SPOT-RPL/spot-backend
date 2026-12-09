import prisma from "../lib/prisma";

export type CreateActivityInput = {
	userUUID: string;
	type: string;
	detail: string;
};

export const createActivity = async (data: CreateActivityInput) => {
	return await prisma.aktivitas.create({
		data: {
			userId: data.userUUID,
			jenis_aktivitas: data.type,
			detail: data.detail,
		},
	});
};

export async function getStudentsActivities(npm: string) {
	return await prisma.aktivitas.findMany({
		where: {
			pengguna: {
				is: {
					mahasiswa: {
						is: { npm },
					},
				},
			},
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
	});
}
