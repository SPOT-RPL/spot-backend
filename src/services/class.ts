import prisma from "../lib/prisma.ts";

export async function listLecturerClasses(nidn: string) {
    return await prisma.kelas.findMany({
        where: { nidn },
        select: {
            id_kelas: true,
            nama_kelas: true,
            matakuliah: {
                select: {
                    nama_mk: true
                }
            }
        }
    });
}

export async function gantiDosenPengampu(idKelas: number, nidnDosenBaru: string) {
    return await prisma.kelas.update({
        where: {
            id_kelas: idKelas
        },
        data: {
            nidn: nidnDosenBaru
        }
    });
}
