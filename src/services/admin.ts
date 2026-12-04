import prisma from "../lib/prisma.ts";
import bcrypt from "bcrypt";
import type { StatusPengguna } from "../../generated/prisma/enums.ts";
import { randomBytes } from "node:crypto";

export async function getAdmin(userUUID: string) {
	return await prisma.admin.findUnique({
		where: {
			UUID: userUUID
		}
	});
}

export async function getAdminStatistics() {
    const data = {
        jumlahDosen: await prisma.lecturer.count(),
        jumlahMahasiswa: await prisma.student.count(),
        jumlahPresentasi: await prisma.jadwalPresentasi.count(),
        jumlahTugasBesar: await prisma.tugasBesar.count()
    };

    return data;
}


export async function getLatestActivity() {
    const data = await prisma.aktivitas.findMany({
        select: {
            jenis_aktivitas: true,
            waktu: true,
            detail: true,
            pengguna: {
                select: {
                    nama_lengkap: true
                }
            }
        }, orderBy: {
            waktu: "desc"
        }, take: 4
    });

    return data;
}
