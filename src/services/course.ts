import type { MatakuliahCreateInput } from "../../generated/prisma/models";
import prisma from "../lib/prisma";

export async function createCourse(data: MatakuliahCreateInput) {
	return await prisma.matakuliah.create({ data: data });
}

export async function getAllCourse(){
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

export async function updateCourse(kodeMk: string, namaMkBaru: string, idKelas: number, namaKelasBaru: string) {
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