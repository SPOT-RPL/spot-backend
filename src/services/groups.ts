import prisma from "../lib/prisma";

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

export async function setGroupMembers(nidn: string, groupId: number, npmAnggota: string[]) {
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

export async function getGroups(projectId: number) {
	return await prisma.tugasBesar.findMany({
		where: {
			id_tubes: projectId
		},
		include: {
			kelompok: {
				include: {
					jadwalPresentasi: true,
					anggotaKelompok: true
				}
			}
		}
	})
}

export async function joinGroup(npm: string, groupId: number) {
	return await prisma.anggotaKelompok.create({
		data: {
			npm_mahasiswa: npm,
			id_kelompok: groupId
		}
	});
}
