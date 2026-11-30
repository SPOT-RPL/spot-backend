import prisma from "../lib/prisma.ts";

export async function getAdmin(userUUID: string) {
	return await prisma.admin.findUnique({
		where: {
			UUID: userUUID
		}
	});
}

////////////////////////////////////////// dashboard //////////////////////////////////////////
export async function getAdminStatistics() {
    const data = {
        jumlahDosen: await prisma.lecturer.count(),
        jumlahMahasiswa: await prisma.student.count(),
        jumlahPresentasi: await prisma.jadwalPresentasi.count(),
        jumlahTugasBesar: await prisma.tugasBesar.count()
    };

    return data;
}
