import prisma from "../lib/prisma.ts";

export async function getAllCourse(){
    return await prisma.matakuliah.findMany({
       select : {
        nama_mk : true,
        kelas : {
            select : {
                nama_kelas : true,
                dosen : {
                    select : {
                        pengguna : {
                            select : {
                                nama_lengkap : true
                            }
                        }
                    }
                }
            }
        }
       }
    });
}

export async function addCourse(
    kodeMk: string,
    namaMk: string,
    namaKelas: string,
    nidn: string
) {
    const data = await prisma.matakuliah.create({
        data: {
            kode_mk: kodeMk,
            nama_mk: namaMk,
            kelas: {
                create: {
                    nama_kelas: namaKelas,
                    dosen: {
                        connect: {
                            nidn: nidn
                        }
                    }
                }
            }
        },
        include: {
            kelas: true
        }
    });

    return data;
}

export async function editCourse(kodeMk: string, namaMkBaru: string, idKelas: number, namaKelasBaru: string) {
    const data = await prisma.matakuliah.update({
        where: {
            kode_mk: kodeMk
        },
        data: {
            nama_mk: namaMkBaru,
            kelas: {
                update: {
                    where: {
                        id_kelas: idKelas
                    },
                    data: {
                        nama_kelas: namaKelasBaru
                    }
                }
            }
        },
        include: {
            kelas: true
        }
    });

    return data;
}

export async function courseDetail(kode_mk : string){
    const data = await prisma.matakuliah.findUnique({
        where : {
            kode_mk :kode_mk,
        }, select : {
            kode_mk : true,
            nama_mk : true,
            kelas : {
                select : {
                    nama_kelas : true,
                    nidn : true,
                    dosen : {
                        select : {
                            pengguna : {
                                select : {
                                    nama_lengkap : true,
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

export async function getAllCourses() {
    return await prisma.matakuliah.findMany({
        include: {
            kelas: {}
        }
    });
}
