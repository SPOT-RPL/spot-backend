import type { KelasWhereInput } from "../../generated/prisma/models.ts";
import prisma from "../lib/prisma.ts";

export async function getClasses(where: KelasWhereInput) {
    return await prisma.kelas.findMany({
        where,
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
