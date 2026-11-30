import { randomBytes } from "node:crypto";
import prisma from "../lib/prisma.ts";
import bcrypt from "bcrypt";
import type { StatusPengguna } from "../../generated/prisma/enums.ts";

export async function getStudent(userUUID: string) {
	return await prisma.student.findUnique({
		where: {
			UUID: userUUID
		}
	})
}

export async function takeCourse(npm: string, classIds: number[]) {
	return await prisma.pengambilanMatakuliah.createMany({
		data: classIds.map((id: number) => ({
			npm_mahasiswa: npm,
			id_kelas: id
		}))
	});
}

export async function getAllStudent() {
    const data = await prisma.student.findMany({
        select: {
            pengguna: {
                select: {
                    nama_lengkap: true,
                    email: true,
                    timeStamp: true,
                    status: true
                }
            }
        }
    });

    return data;
}

export async function addStudents(nama_lengkap: string, npm: string, email: string) {
    const passwordAwal = randomBytes(12).toString("base64");

    const hashedPassword = await bcrypt.hash(passwordAwal, 12);

    const data = await prisma.pengguna.create({
        data: {
            nama_lengkap: nama_lengkap,
            email: email,
            password: hashedPassword,
            role: "Student",
            mahasiswa: {
                create: {
                    npm: npm
                }
            }
        },
        select: {
            UUID: true,
            nama_lengkap: true,
            email: true,
            mahasiswa: {
                select: {
                    npm: true
                }
            }
        }
    });

    return data;
}

export async function studentDetail(npm: string) {
    const data = await prisma.student.findUnique({
        where: {
            npm: npm
        }, select: {
            npm: true,
            pengguna: {
                select: {
                    nama_lengkap: true,
                    email: true,
                    status: true
                }
            }, pengambilanMatakuliah: {
                select: {
                    id_kelas: true,
                    kelas: {
                        select: {
                            nama_kelas: true,
                            matakuliah: {
                                select: {
                                    nama_mk: true
                                }
                            }
                        }
                    }
                }
            }
        }
    })
    return data;
}

export async function editStudent(nama_lengkap: string, npmBaru: string, npmLama: string, email: string, statusPengguna: StatusPengguna, idKelasDihapus: number[]) {
    const deleted = await prisma.pengambilanMatakuliah.deleteMany({
        where: {
            npm_mahasiswa: npmLama,
            id_kelas: {
                in: idKelasDihapus
            }
        }
    })


    const data = await prisma.student.update({
        where: {
            npm: npmLama,
        },
        data: {
            npm: npmBaru,
            pengguna: {
                update: {
                    nama_lengkap: nama_lengkap,
                    email: email,
                    status: statusPengguna
                }
            }
        }
    })

    return { data, deleted };
}

export async function getTakenCourses(npm: string) {
    return await prisma.matakuliah.findMany({
		where: {
			kelas: {
				some: {
					pengambilanMatakuliah: {
						some: {
							npm_mahasiswa: npm
						}
					}
				}
			}
		},
        include: {
            kelas: {}
        },
    });
}

export async function cekMahasiswa(npm: string, email: string) {
    const mahasiswa = await prisma.pengguna.findFirst({
        where: {
            OR: [
                { email: email },
                {
                    mahasiswa: {
                        is: { npm: npm }
                    }
                }
            ]
        }
    })

    return mahasiswa !== null
}
