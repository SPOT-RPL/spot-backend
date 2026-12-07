import prisma from "../lib/prisma";

export async function getPresentationSchedule() {
    const data = await prisma.jadwalPresentasi.findMany({
        select: {
            tanggal: true,
            jam_mulai: true,
            jam_selesai: true,
            kelompok: {
                select: {
                    tugasBesar: {
                        select: {
                            statusPendaftaran: true,
                            kelas: {
                                select: {
                                    nama_kelas: true,
                                    matakuliah: {
                                        select: {
                                            nama_mk: true,
                                        }
                                    }, dosen: {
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
                    }
                }
            }
        }, orderBy: {
            tanggal: "asc"
        }, take:4
    })

    return data;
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

export async function getLecturerTeachingSchedule(nidn: string) {
    return await prisma.jadwalKuliah.findMany({
        where: {
            kelas: { nidn: nidn }
        },
        select: {
            id_jadwalKuliah: true,
            hari: true,
            jam_mulai: true,
            jam_akhir: true,
			ruangan: true,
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
                lt: jamSelesai
            },
            jam_selesai: {
                gt: jamMulai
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
        jam_mulai: jamMulai,
        jam_selesai: jamSelesai,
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

export async function getLecturerExamSchedule(nidn: string) {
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

export async function getStudentClassSchedule(npm: string) {
	return await prisma.pengambilanMatakuliah.findMany({
		where: {
			npm_mahasiswa: npm
		},
		select: {
			kelas: {
				select: {
					matakuliah: true,
					nama_kelas: true,
					dosen: {
						select: {
							pengguna: {
								select: {
									nama_lengkap: true
								}
							}
						}
					},
					jadwalKuliah: true
				}
			}
		}
	})
}

export async function getStudentExamSchedule(npm: string) {
	return await prisma.pengambilanMatakuliah.findMany({
		where: {
			npm_mahasiswa: npm
		},
		select: {
			kelas: {
				select: {
                    nama_kelas: true,
					matakuliah: {
						select: {
							nama_mk: true,
							jadwalUjian: {
                                include:{
                                    ruangan:true,
                                }
                            }
						}
					}
				}
			}
		}
	})
}

export async function getStudentPresentationSchedule(npm: string) {
	return await prisma.jadwalPresentasi.findMany({
		where: {
			kelompok: {
				anggotaKelompok: {
					some: {
						npm_mahasiswa: npm
					}
				}
			}
		},
        select: {
            tanggal: true,
            jam_mulai: true,
            jam_selesai: true,
            kelompok: {
                select: {
                    tugasBesar: {
                        select: {
                            pendaftaran_akhir:true,
                            statusPendaftaran: true,
                            kelas: {
                                select: {
                                    nama_kelas: true,
                                    matakuliah: {
                                        select: {
                                            nama_mk: true,
                                        }
                                    }, dosen: {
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
                    }
                }
            },
            ruangan:{
                select:{
                    nama_ruangan:true,
                }
            }
        }, orderBy: {
            tanggal: "asc"
        }
	});
}
