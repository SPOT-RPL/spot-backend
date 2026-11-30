import { randomBytes } from "node:crypto";
import prisma from "../lib/prisma";
import bcrypt from "bcrypt";
import type { StatusPengguna } from "../../generated/prisma/enums.ts";

///////////////////////////////// homepage dosen /////////////////////////////////
export async function getLecturer(userUUID: string) {
    return await prisma.lecturer.findUnique({
        where: {
            UUID: userUUID
        },
        select: {
            nidn: true,
            pengguna: {
                select: {
                    nama_lengkap: true
                }
            }
        }
    });
}

export async function getLecturerStatistics(nidn: string) {
    const today = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }));

    const [courses, projects, jadwal] = await Promise.all([
        prisma.matakuliah.count({
            where: {
                kelas: {
                    some: { nidn: nidn }
                }
            }
        }),

        prisma.tugasBesar.count({
            where: {
                kelas: { nidn: nidn }
            }
        }),

        prisma.jadwalPresentasi.count({
            where: {
                tanggal: { gte: today },
                kelompok: {
                    tugasBesar: {
                        kelas: { nidn: nidn }
                    }
                }
            }
        })
    ]);

    return { courses, projects, jadwal };
}


export async function getAllLecturer() {
    const data = await prisma.lecturer.findMany({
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

export async function addLecturer(nama_lengkap: string, nidn: string, email: string) {
    const passwordAwal = randomBytes(12).toString("base64");

    const hashedPassword = await bcrypt.hash(passwordAwal, 12);

    const data = await prisma.pengguna.create({
        data: {
            nama_lengkap: nama_lengkap,
            email: email,
            password: hashedPassword,
            role: "Lecturer",
            dosen: {
                create: {
                    nidn: nidn
                }
            }
        },
        select: {
            UUID: true,
            nama_lengkap: true,
            email: true,
            dosen: {
                select: {
                    nidn: true
                }
            }
        }
    });

    return data;
}

export async function lecturerDetail(nidn: string) {
    const data = await prisma.lecturer.findUnique({
        where: {
            nidn: nidn
        }, select: {
            nidn : true,
            pengguna : {
                select : {
                    nama_lengkap : true,
                    email : true, 
                    status : true,
                }
            },
            kelas : {
                select : {
                    nama_kelas : true,
                    matakuliah : {
                        select : {
                            nama_mk : true
                        }
                    }
                }
            }
        }
    })
    return data;
}

export async function editLecturer(nama_lengkap: string, nidnBaru: string, nidnLama: string, email: string, statusPengguna: StatusPengguna) {
    const data = await prisma.lecturer.update({
        where: {
            nidn: nidnLama
        }, data: {
            nidn: nidnBaru,
            pengguna: {
                update: {
                    nama_lengkap: nama_lengkap,
                    email: email,
                    status: statusPengguna
                }
            }
        }
    });

    return data;
}

export async function cekDosen(nidn : string){
    const dosen = await prisma.lecturer.findFirst({
        where : {
            nidn : nidn
        }
    })

    return dosen !== null
}
