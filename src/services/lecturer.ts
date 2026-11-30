import prisma from "../lib/prisma";

export async function getLecturer(userUUID: string) {
	return await prisma.dosen.findUnique({
		where: {
			UUID: userUUID
		}
	});
}
