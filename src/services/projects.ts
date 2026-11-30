import type { Admin, Lecturer, Student } from "../../generated/prisma/client.ts";
import prisma from "../lib/prisma.ts";

export async function canAccess(projectId: number, student?: Student, lecturer?: Lecturer, admin?: Admin) {
	const [studentAccess, lecturerAccess] = await Promise.all([
		student ? isStudentEnrolled(student?.npm, projectId) : false,
		lecturer ? 
	]);
}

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

export async function createProject(nidn: string, idKelas: number, deskripsi: string, pendaftaranMulai: string, pendaftaranAkhir: string, jumlahKelompok: number, maksimalAnggota: number) {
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

export async function getAllTubesMatakuliah(npm: string) {
    const data = await prisma.tugasBesar.findMany({
        where: {
            kelas : {
                pengambilanMatakuliah : {
					some: {
						npm_mahasiswa: npm
					}
                }
            }
        }, include : {
            kelas : {
                include : {
                    matakuliah : true,
                    dosen : {
                        include : {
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

    return data;
}

export async function getProjects(npm: string) {
	return await prisma.tugasBesar.findMany({
		where: {
			kelas: {
				pengambilanMatakuliah: {
					some: {
						npm_mahasiswa: npm
					}
				}
			}
		},
		select: {
			deskripsi: true,
			kelas: {
				select: {
					dosen: {
						select: {
							pengguna: {
								
							}
						}
					}
				}
			}
		}
	})
}

export async function isStudentEnrolled(npm: string, projectId: number) {
	const project = await prisma.tugasBesar.findFirst({
		where: {
			id_tubes: projectId,
			kelas: {
				pengambilanMatakuliah: {
					some: {
						npm_mahasiswa: npm
					}
				}
			}
		},
		select: {
			id_tubes: true
		}
	});

	return project !== null;
}
