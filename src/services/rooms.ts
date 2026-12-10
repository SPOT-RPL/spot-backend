import prisma from "../lib/prisma";

export async function getRooms() {
	return await prisma.ruangan.findMany();
}
