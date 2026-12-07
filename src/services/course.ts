import type { Hari } from "../../generated/prisma/enums";
import type { MatakuliahCreateInput } from "../../generated/prisma/models";
import prisma from "../lib/prisma";

export type createCourseInput = {
    kode_mk: string;
    nama_mk: string;
    nama_kelas: string;
    nidn: string;
    jadwalKuliah: { 
        hari: Hari;
        jam_mulai: string;
        jam_akhir: string;
        id_ruangan: number;
    }[]
}

export async function createCourse(input: createCourseInput) {
    const { kode_mk, nama_mk, nama_kelas, nidn, jadwalKuliah } = input;

    return prisma.matakuliah.create({
        data: {
            kode_mk,
            nama_mk,
            kelas: {
                create: {
                    nama_kelas,
                    dosen: { connect: { nidn } },
                    jadwalKuliah : {
                        createMany : {data : jadwalKuliah}
                    }
                }
            }
        }, include : {
            kelas : {include : {jadwalKuliah : true} }
        }
    })
}

export async function getAllCourse() {
    return await prisma.matakuliah.findMany({
       select : {
           kode_mk:true,
           nama_mk : true,
           kelas : {
               select : {
                   id_kelas:true,
                   nama_kelas : true,
                   dosen : {
                       select : {
                        nidn : true,
                           pengguna : {
                               select : {
                                   nama_lengkap : true
                               }
                           }
                       }
                   }, jadwalKuliah : {
                    select : {
                        hari : true,
                        jam_mulai : true,
                        jam_akhir : true,
                        ruangan : {
                            select : {
                                nama_ruangan :true,
                            }
                        }
                    }
                   }
               }
           }
       }
    });
}

export type updateCourseInput = createCourseInput & {idKelas : number};

export async function updateCourse({kode_mk, idKelas, nama_mk, nama_kelas, nidn, jadwalKuliah} : updateCourseInput) {
    return prisma.$transaction(async tx => {
        const kelas = await tx.kelas.findFirst({
            where: { id_kelas: idKelas, kode_mk },
            select: { id_kelas: true }
        });

        if (!kelas) return { status: "not_found" } as const;

        const sesiBertabrakan = jadwalKuliah.some((sesi, index) =>
            jadwalKuliah.slice(index + 1).some(lain =>
                sesi.hari === lain.hari &&
                sesi.jam_mulai < lain.jam_akhir &&
                sesi.jam_akhir > lain.jam_mulai
            )
        );

        if (sesiBertabrakan) {
            return {
                status: "conflict",
                message: "Ada sesi yang saling bentrok dalam jadwal baru"
            } as const;
        }

        const bentrok = await tx.jadwalKuliah.findFirst({
            where: {
                id_kelas: { not: idKelas },
                OR: jadwalKuliah.map(sesi => ({
                    hari: sesi.hari,
                    jam_mulai: { lt: sesi.jam_akhir },
                    jam_akhir: { gt: sesi.jam_mulai },
                    OR: [{ kelas: { nidn } }, { id_ruangan: sesi.id_ruangan }]
                }))
            },
            include: {
                kelas: { select: { nidn: true, kode_mk: true, nama_kelas: true } }
            }
        });

        if (bentrok) {
            return {
                status: "conflict",
                message: bentrok.kelas.nidn === nidn
                    ? "Dosen sudah mengajar pada jam tersebut"
                    : "Ruangan sudah dipakai pada jam tersebut",
                bentrok
            } as const;
        }

        await tx.jadwalKuliah.deleteMany({ where: { id_kelas: idKelas } });

        const data = await tx.matakuliah.update({
            where: { kode_mk },
            data: {
                nama_mk,
                kelas: {
                    update: {
                        where: { id_kelas: idKelas },
                        data: {
                            nama_kelas,
                            dosen: { connect: { nidn } },
                            jadwalKuliah: { createMany: { data: jadwalKuliah } }
                        }
                    }
                }
            },
            include: {
                kelas: {
                    where: { id_kelas: idKelas },
                    include: { jadwalKuliah: true }
                }
            }
        });

        return { status: "updated", data } as const;
    }, { isolationLevel: "Serializable" });
}

export async function courseDetail(kode_mk: string) {
    const data = await prisma.matakuliah.findUnique({
        where: {
            kode_mk: kode_mk,
        }, select: {
            kode_mk: true,
            nama_mk: true,
            kelas: {
                select: {
                    nama_kelas: true,
                    nidn: true,
                    dosen: {
                        select: {
                            pengguna: {
                                select: {
                                    nama_lengkap: true,
                                }
                            }
                        }
                    }
                }
            }
        }
    });

    return data;
}

export async function getAllStudentProject(npm: string) {
    const data = await prisma.tugasBesar.findMany({
        where: {
            kelas: {
                pengambilanMatakuliah: {
                    some: {
                        npm_mahasiswa: npm
                    }
                }
            }
        }, include: {
            kelas: {
                include: {
                    matakuliah: true,
                    dosen: {
                        include: {
                            pengguna: {
                                select: {
                                    nama_lengkap: true
                                }
                            }
                        }
                    }
                }
            }
        }
    });

    return data;
}