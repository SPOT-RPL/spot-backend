import prisma from "../lib/prisma";

export async function getLecturer(userUUID: string) {
	return await prisma.dosen.findUnique({
		where: {
			UUID: userUUID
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
