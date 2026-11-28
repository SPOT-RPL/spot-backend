import prisma from "../lib/prisma";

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

export async function getStatistics(nidn: string) {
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

export async function getLecturerCourses(nidn: string) {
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

export async function getWeeklyPresentations(nidn: string) {
    const monday = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }));
    monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);

    const nextMonday = new Date(monday);
    nextMonday.setUTCDate(monday.getUTCDate() + 7);

    return await prisma.jadwalPresentasi.findMany({
        where: {
            tanggal: {
                gte: monday,
                lt: nextMonday
            },
            kelompok: {
                tugasBesar: {
                    kelas: { nidn: nidn }
                }
            }
        },
        select: {
            id_jadwal: true,
            tanggal: true,
            jam_mulai: true,
            jam_selesai: true,
            kelompok: {
                select: {
                    id_kelompok: true,
                    tugasBesar: {
                        select: {
                            kelas: {
                                select: {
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
            }
        },
        orderBy: [
            { tanggal: "asc" },
            { jam_mulai: "asc" }
        ],
        take: 4
    });
}

export async function getLatestActivity(userUUID: string) {
    return await prisma.aktivitas.findMany({
        where: {
            userId: userUUID
        },
        select: {
            id_aktivitas: true,
            jenis_aktivitas: true,
            detail: true,
            waktu: true
        },
        orderBy: {
            waktu: "desc"
        },
    });
}

///////////////////////////////// jadwal dosen /////////////////////////////////
export async function getSchedule(nidn: string) {
    return await prisma.jadwalKuliah.findMany({
        where: {
            kelas: { nidn: nidn }
        },
        select: {
            id_jadwalKuliah: true,
            hari: true,
            jam_mulai: true,
            jam_akhir: true,
            kelas: {
                select: {
                    nama_kelas: true,
                    matakuliah: {
                        select: {
                            nama_mk: true
                        }
                    },
                    dosen: {
                        select: {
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
}

export async function checkScheduleConflict(nidn: string, groupId: number, tanggal: string, jamMulai: string, jamSelesai: string) {
    const kelompok = await prisma.kelompok.findFirst({
        where: {
            id_kelompok: groupId,
            tugasBesar: {
                kelas: { nidn: nidn }
            }
        },
        select: {
            anggotaKelompok: {
                select: {
                    npm_mahasiswa: true
                }
            }
        }
    });

    if (!kelompok) return null;

    const npmAnggota = kelompok.anggotaKelompok.map(anggota => anggota.npm_mahasiswa);

    const konflik = await prisma.jadwalPresentasi.findFirst({
        where: {
            tanggal: new Date(`${tanggal}T00:00:00.000Z`),
            jam_mulai: {
                lt: new Date(`1970-01-01T${jamSelesai}:00.000Z`)
            },
            jam_selesai: {
                gt: new Date(`1970-01-01T${jamMulai}:00.000Z`)
            },
            id_kelompok: {
                not: groupId
            },
            kelompok: {
                anggotaKelompok: {
                    some: {
                        npm_mahasiswa: { in: npmAnggota }
                    }
                }
            }
        },
        select: {
            id_kelompok: true,
            jam_mulai: true,
            jam_selesai: true
        }
    });

    return {
        bentrok: konflik !== null,
        konflik: konflik
    };
}

export async function saveGroupSchedule(nidn: string, groupId: number, tanggal: string, jamMulai: string, jamSelesai: string, idRuangan: number) {
    const checking = await checkScheduleConflict(nidn, groupId, tanggal, jamMulai, jamSelesai);

    if (!checking) return null;

    if (checking.bentrok) {
        return { bentrok: true, konflik: checking.konflik };
    }

    const data = {
        tanggal: new Date(`${tanggal}T00:00:00.000Z`),
        jam_mulai: new Date(`1970-01-01T${jamMulai}:00.000Z`),
        jam_selesai: new Date(`1970-01-01T${jamSelesai}:00.000Z`),
        id_ruangan: idRuangan
    };

    const jadwalLama = await prisma.jadwalPresentasi.findFirst({
        where: { id_kelompok: groupId }
    });

    if (jadwalLama) {
        return await prisma.jadwalPresentasi.update({
            where: { id_jadwal: jadwalLama.id_jadwal },
            data: data
        });
    }

    return await prisma.jadwalPresentasi.create({
        data: {
            ...data,
            id_kelompok: groupId
        }
    });
}

///////////////////////////////// jadwal ujian dosen /////////////////////////////////
export async function getExamSchedule(nidn: string) {
    return await prisma.jadwalUjian.findMany({
        where: {
            matakuliah: {
                kelas: {
                    some: { nidn: nidn }
                }
            }
        },
        select: {
            id_jadwalUjian: true,
            tanggal: true,
            jam_mulai: true,
            jam_selesai: true,
            matakuliah: {
                select: {
                    nama_mk: true,
                    kelas: {
                        where: { nidn: nidn },
                        select: {
                            nama_kelas: true
                        }
                    }
                }
            },
            ruangan: {
                select: {
                    nama_ruangan: true
                }
            }
        },
        orderBy: [
            { tanggal: "asc" },
            { jam_mulai: "asc" }
        ]
    });
}

///////////////////////////////// tugas besar /////////////////////////////////
export async function findProject(nidn: string, namaTugasBesar: string) {
    return await prisma.tugasBesar.findMany({
        where: {
            kelas: {
                nidn: nidn,
                matakuliah: {
                    nama_mk: {
                        contains: namaTugasBesar,
                        mode: "insensitive"
                    }
                }
            }
        },
        select: {
            id_tubes: true,
            statusPendaftaran: true,
            pendaftaran_mulai: true,
            pendaftaran_akhir: true,
            kelas: {
                select: {
                    nama_kelas: true,
                    matakuliah: {
                        select: {
                            nama_mk: true
                        }
                    }
                }
            },
            kelompok: {
                select: {
                    _count: {
                        select: {
                            anggotaKelompok: true
                        }
                    }
                }
            }
        }
    });
}

///////////////////////////////// kelola tugas besar /////////////////////////////////
export async function getLecturerProjectDetail(nidn: string, idTubes: number) {
    return await prisma.tugasBesar.findFirst({
        where: {
            id_tubes: idTubes,
            kelas: { nidn: nidn }
        },
        select: {
            statusPendaftaran: true,
            pendaftaran_mulai: true,
            pendaftaran_akhir: true,
            pendaftaran_dibuka: true,
            jumlah_kel: true,
            maksimal_kel: true,
            kelas: {
                select: {
                    nama_kelas: true,
                    matakuliah: {
                        select: {
                            nama_mk: true
                        }
                    },
                    dosen: {
                        select: {
                            pengguna: {
                                select: {
                                    nama_lengkap: true
                                }
                            }
                        }
                    }
                }
            },
            kelompok: {
                select: {
                    id_kelompok: true,
                    statusKelompok: true,
                    anggotaKelompok: {
                        select: {
                            npm_mahasiswa: true,
                            mahasiswa: {
                                select: {
                                    pengguna: {
                                        select: {
                                            nama_lengkap: true
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
                orderBy: {
                    id_kelompok: "asc"
                }
            }
        }
    });
}

export async function getGroupDetail(nidn: string, groupId: number) {
    return await prisma.kelompok.findFirst({
        where: {
            id_kelompok: groupId,
            tugasBesar: {
                kelas: { nidn: nidn }
            }
        },
        select: {
            id_kelompok: true,
            statusKelompok: true,
            tugasBesar: {
                select: {
                    maksimal_kel: true,
                    kelas: {
                        select: {
                            nama_kelas: true
                        }
                    }
                }
            },
            jadwalPresentasi: {
                select: {
                    tanggal: true,
                    jam_mulai: true,
                    jam_selesai: true,
                    ruangan: {
                        select: {
                            nama_ruangan: true
                        }
                    }
                }
            },
            anggotaKelompok: {
                select: {
                    npm_mahasiswa: true,
                    mahasiswa: {
                        select: {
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
}

export async function saveGroup(nidn: string, groupId: number, npmAnggota: string[]) {
    const kelompok = await prisma.kelompok.findFirst({
        where: {
            id_kelompok: groupId,
            tugasBesar: {
                kelas: { nidn: nidn }
            }
        },
        include: {
            tugasBesar: true
        }
    });

    if (!kelompok) return null;

    const anggota = [...new Set(npmAnggota)];

    if (anggota.length > kelompok.tugasBesar.maksimal_kel) {
        throw new Error("Group is full");
    }

    return await prisma.$transaction(async (tx) => {
        await tx.anggotaKelompok.deleteMany({
            where: {
                id_kelompok: groupId,
                npm_mahasiswa: { notIn: anggota }
            }
        });

        await tx.anggotaKelompok.createMany({
            data: anggota.map(npm => ({
                id_kelompok: groupId,
                npm_mahasiswa: npm
            })),
            skipDuplicates: true
        });

        return await tx.kelompok.update({
            where: { id_kelompok: groupId },
            data: {
                statusKelompok: anggota.length === kelompok.tugasBesar.maksimal_kel ? "Penuh" : "Terbuka"
            }
        });
    });
}

export async function saveRegistration(nidn: string, idTubes: number, mulai: string, akhir: string, jumlahKelompok: number, maksimalAnggota: number, dibuka: boolean) {
    const tubes = await prisma.tugasBesar.findFirst({
        where: {
            id_tubes: idTubes,
            kelas: { nidn: nidn }
        },
        select: {
            kelompok: {
                select: {
                    id_kelompok: true,
                    _count: {
                        select: {
                            anggotaKelompok: true,
                            jadwalPresentasi: true
                        }
                    }
                },
                orderBy: {
                    id_kelompok: "desc"
                }
            }
        }
    });

    if (!tubes) return null;

    if (tubes.kelompok.some(k => k._count.anggotaKelompok > maksimalAnggota)) {
        throw new Error("Capacity too small");
    }

    const selisih = jumlahKelompok - tubes.kelompok.length;

    const kosong = tubes.kelompok.filter(k =>
        k._count.anggotaKelompok === 0 &&
        k._count.jadwalPresentasi === 0
    );

    if (selisih < 0 && kosong.length < -selisih) {
        throw new Error("Not enough empty groups");
    }

    return await prisma.$transaction(async (tx) => {
        if (selisih > 0) {
            await tx.kelompok.createMany({
                data: Array.from({ length: selisih }, () => ({
                    id_tubes: idTubes,
                    statusKelompok: "Terbuka" as const,
                    timestamp: new Date()
                }))
            });
        }

        if (selisih < 0) {
            await tx.kelompok.deleteMany({
                where: {
                    id_kelompok: {
                        in: kosong.slice(0, -selisih).map(k => k.id_kelompok)
                    }
                }
            });
        }

        return await tx.tugasBesar.update({
            where: { id_tubes: idTubes },
            data: {
                pendaftaran_mulai: new Date(mulai),
                pendaftaran_akhir: new Date(akhir),
                jumlah_kel: jumlahKelompok,
                maksimal_kel: maksimalAnggota,
                pendaftaran_dibuka: dibuka
            }
        });
    });
}

///////////////////////////////// tambah tugas besar /////////////////////////////////
export async function addProject(nidn: string, idKelas: number, deskripsi: string, pendaftaranMulai: string, pendaftaranAkhir: string, jumlahKelompok: number, maksimalAnggota: number) {
    const kelas = await prisma.kelas.findFirst({
        where: {
            id_kelas: idKelas,
            nidn: nidn
        }
    });

    if (!kelas) return null;

    return await prisma.tugasBesar.create({
        data: {
            deskripsi: deskripsi,
            jumlah_kel: jumlahKelompok,
            maksimal_kel: maksimalAnggota,
            pendaftaran_mulai: new Date(pendaftaranMulai),
            pendaftaran_akhir: new Date(pendaftaranAkhir),
            statusPendaftaran: "Pendaftaran",
            kelas: {
                connect: { id_kelas: idKelas }
            },
            kelompok: {
                create: Array.from({ length: jumlahKelompok }, () => ({
                    statusKelompok: "Terbuka" as const,
                    timestamp: new Date()
                }))
            }
        },
        include: {
            kelompok: true
        }
    });
}