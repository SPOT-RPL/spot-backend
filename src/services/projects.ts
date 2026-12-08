import type { statusTugasBesar } from "../../generated/prisma/enums.ts";
import prisma from "../lib/prisma.ts";

export async function getProject(projectId: number) {
	return await prisma.tugasBesar.findFirst({
		where: {
			id_tubes: projectId,
		},
		include: {
			kelas: {
				include: {
					dosen: {
						select: {
							pengguna: {
								select: {
									nama_lengkap: true,
									email: true,
								},
							},
						},
					},
					matakuliah: true,
				},
			},
		},
	});
}

export async function getProjectGroups(projectId: number) {
	return await prisma.kelompok.findMany({
		where: {
			id_tubes: projectId,
		},
		include: {
			jadwalPresentasi: {
				include: {
					ruangan: true,
				},
			},
			anggotaKelompok: {
				include: {
					mahasiswa: {
						select: {
							pengguna: {
								select: {
									nama_lengkap: true,
									email: true,
								},
							},
						},
					},
				},
			},
		},
	});
}

export async function getProjectGroupDetail(groupId: number) {
	return await prisma.kelompok.findFirst({
		where: {
			id_kelompok: groupId,
		},
		select: {
			id_kelompok: true,
			statusKelompok: true,
			tugasBesar: {
				select: {
					maksimal_kel: true,
					kelas: {
						select: {
							nama_kelas: true,
						},
					},
				},
			},
			jadwalPresentasi: {
				select: {
					tanggal: true,
					jam_mulai: true,
					jam_selesai: true,
					ruangan: {
						select: {
							nama_ruangan: true,
						},
					},
				},
			},
			anggotaKelompok: {
				select: {
					npm_mahasiswa: true,
					mahasiswa: {
						select: {
							pengguna: {
								select: {
									nama_lengkap: true,
								},
							},
						},
					},
				},
			},
		},
	});
}

export async function getProjectWithGroup(groupId: number) {
	return await prisma.tugasBesar.findFirst({
		where: {
			kelompok: {
				some: {
					id_kelompok: groupId,
				},
			},
		},
		include: {
			kelas: {
				include: {
					matakuliah: true,
				},
			},
		},
	});
}

export async function setProjectGroupMembers(
	groupId: number,
	npmAnggota: string[],
) {
	const kelompok = await prisma.kelompok.findFirst({
		where: {
			id_kelompok: groupId,
		},
		include: {
			tugasBesar: true,
		},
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
				npm_mahasiswa: { notIn: anggota },
			},
		});

		await tx.anggotaKelompok.createMany({
			data: anggota.map((npm) => ({
				id_kelompok: groupId,
				npm_mahasiswa: npm,
			})),
			skipDuplicates: true,
		});

		return await tx.kelompok.update({
			where: { id_kelompok: groupId },
			data: {
				statusKelompok:
					anggota.length === kelompok.tugasBesar.maksimal_kel
						? "Penuh"
						: "Terbuka",
			},
		});
	});
}

export async function joinProjectGroup(npm: string, groupId: number) {
	return await prisma.anggotaKelompok.create({
		data: {
			npm_mahasiswa: npm,
			id_kelompok: groupId,
		},
	});
}

export type ProjectCreateInput = {
	nidn: string;
	idKelas: number;
	deskripsi: string;
	pendaftaranMulai: string;
	pendaftaranAkhir: string;
	jumlahKelompok: number;
	maksimalAnggota: number;
};

export async function createProject(input: ProjectCreateInput) {
	const kelas = await prisma.kelas.findFirst({
		where: {
			id_kelas: input.idKelas,
			nidn: input.nidn,
		},
	});

	if (!kelas) return null;

	return await prisma.tugasBesar.create({
		data: {
			deskripsi: input.deskripsi,
			jumlah_kel: input.jumlahKelompok,
			maksimal_kel: input.maksimalAnggota,
			pendaftaran_mulai: new Date(input.pendaftaranMulai),
			pendaftaran_akhir: new Date(input.pendaftaranAkhir),
			statusPendaftaran: "Pendaftaran",
			kelas: {
				connect: { id_kelas: input.idKelas },
			},
			kelompok: {
				create: Array.from({ length: input.jumlahKelompok }, () => ({
					statusKelompok: "Terbuka" as const,
					timestamp: new Date(),
				})),
			},
		},
		include: {
			kelompok: true,
		},
	});
}

export type ProjectUpdateInput = {
	projectId: number;
	start: string;
	end: string;
	groupAmount: number;
	maxGroupSize: number;
	groupStatus: boolean;
};

export async function updateProject(input: ProjectUpdateInput) {
	const tubes = await prisma.tugasBesar.findFirst({
		where: {
			id_tubes: input.projectId,
		},
		select: {
			kelompok: {
				select: {
					id_kelompok: true,
					_count: {
						select: {
							anggotaKelompok: true,
							jadwalPresentasi: true,
						},
					},
				},
				orderBy: {
					id_kelompok: "desc",
				},
			},
		},
	});

	if (!tubes) return null;

	if (
		tubes.kelompok.some((k) => k._count.anggotaKelompok > input.maxGroupSize)
	) {
		throw new Error("Capacity too small");
	}

	const selisih = input.groupAmount - tubes.kelompok.length;

	const kosong = tubes.kelompok.filter(
		(k) => k._count.anggotaKelompok === 0 && k._count.jadwalPresentasi === 0,
	);

	if (selisih < 0 && kosong.length < -selisih) {
		throw new Error("Not enough empty groups");
	}

	return await prisma.$transaction(async (tx) => {
		if (selisih > 0) {
			await tx.kelompok.createMany({
				data: Array.from({ length: selisih }, () => ({
					id_tubes: input.projectId,
					statusKelompok: "Terbuka" as const,
					timestamp: new Date(),
				})),
			});
		}

		if (selisih < 0) {
			await tx.kelompok.deleteMany({
				where: {
					id_kelompok: {
						in: kosong.slice(0, -selisih).map((k) => k.id_kelompok),
					},
				},
			});
		}

		return await tx.tugasBesar.update({
			where: { id_tubes: input.projectId },
			data: {
				pendaftaran_mulai: new Date(input.start),
				pendaftaran_akhir: new Date(input.end),
				jumlah_kel: input.groupAmount,
				maksimal_kel: input.maxGroupSize,
				pendaftaran_dibuka: input.groupStatus,
			},
		});
	});
}

export async function setStudentProjectGroup(npm: string, groupId: number) {
    return prisma.$transaction(async tx => {
        const tujuan = await tx.kelompok.findFirst({
            where: {
                id_kelompok: groupId,
                tugasBesar: {
                    kelas: {
                        pengambilanMatakuliah: { some: { npm_mahasiswa: npm } }
                    }
                }
            },
            include: {
                tugasBesar: true,
                _count: { select: { anggotaKelompok: true } }
            }
        });

        if (!tujuan) return null;

        const keanggotaan = {
            npm_mahasiswa: npm,
            id_kelompok: groupId
        };

        const kelompokSaatIni = await tx.kelompok.findMany({
            where: {
                id_tubes: tujuan.id_tubes,
                anggotaKelompok: { some: { npm_mahasiswa: npm } }
            },
            select: {
                id_kelompok: true,
                _count: { select: { anggotaKelompok: true } }
            }
        });

        const sudahDiTujuan = kelompokSaatIni.some(k => k.id_kelompok === groupId);
        const kelompokLama = kelompokSaatIni.filter(k => k.id_kelompok !== groupId);

        if (sudahDiTujuan && kelompokLama.length === 0) return keanggotaan;

        const tugas = tujuan.tugasBesar;
        const sekarang = new Date();
        const kapasitas = tugas.maksimal_kel;
        const jumlahTujuan = tujuan._count.anggotaKelompok;

        if (
            tugas.statusPendaftaran !== "Pendaftaran" ||
            sekarang < tugas.pendaftaran_mulai ||
            sekarang > tugas.pendaftaran_akhir
        ) {
            throw new Error("Registration is closed");
        }

        if (!sudahDiTujuan && jumlahTujuan >= kapasitas) {
            throw new Error("Group is full");
        }

        if (kelompokLama.length > 0) {
            await tx.anggotaKelompok.deleteMany({
                where: {
                    npm_mahasiswa: npm,
                    id_kelompok: { in: kelompokLama.map(k => k.id_kelompok) }
                }
            });
        }

        if (!sudahDiTujuan) {
            await tx.anggotaKelompok.create({ data: keanggotaan });
        }

        const jumlahSetelahPindah = [
            ...kelompokLama.map(k => ({
                id: k.id_kelompok,
                jumlah: k._count.anggotaKelompok - 1
            })),
            { id: groupId, jumlah: jumlahTujuan + (sudahDiTujuan ? 0 : 1) }
        ];

        for (const status of ["Penuh", "Terbuka"] as const) {
            const ids = jumlahSetelahPindah
                .filter(k => (k.jumlah >= kapasitas ? "Penuh" : "Terbuka") === status)
                .map(k => k.id);

            if (ids.length > 0) {
                await tx.kelompok.updateMany({
                    where: { id_kelompok: { in: ids } },
                    data: { statusKelompok: status }
                });
            }
        }

        return keanggotaan;
    }, { isolationLevel: "Serializable" });
}
export async function updateProjectStatus(
	projectId: number,
	status: statusTugasBesar,
) {
	return await prisma.tugasBesar.update({
		where: { id_tubes: projectId },
		data: {
			statusPendaftaran: status,
		},
	});
}

export async function setStudentProjectGroup(npm: string, groupId: number) {
	return prisma.$transaction(
		async (tx) => {
			const tujuan = await tx.kelompok.findFirst({
				where: {
					id_kelompok: groupId,
					tugasBesar: {
						kelas: {
							pengambilanMatakuliah: { some: { npm_mahasiswa: npm } },
						},
					},
				},
				include: {
					tugasBesar: true,
					_count: { select: { anggotaKelompok: true } },
				},
			});

			if (!tujuan) return null;

			const keanggotaan = {
				npm_mahasiswa: npm,
				id_kelompok: groupId,
			};

			const kelompokSaatIni = await tx.kelompok.findMany({
				where: {
					id_tubes: tujuan.id_tubes,
					anggotaKelompok: { some: { npm_mahasiswa: npm } },
				},
				select: {
					id_kelompok: true,
					_count: { select: { anggotaKelompok: true } },
				},
			});

			const sudahDiTujuan = kelompokSaatIni.some(
				(k) => k.id_kelompok === groupId,
			);
			const kelompokLama = kelompokSaatIni.filter(
				(k) => k.id_kelompok !== groupId,
			);

			if (sudahDiTujuan && kelompokLama.length === 0) return keanggotaan;

			const tugas = tujuan.tugasBesar;
			const sekarang = new Date();
			const kapasitas = tugas.maksimal_kel;
			const jumlahTujuan = tujuan._count.anggotaKelompok;

			if (
				tugas.statusPendaftaran !== "Pendaftaran" ||
				sekarang < tugas.pendaftaran_mulai ||
				sekarang > tugas.pendaftaran_akhir
			) {
				throw new Error("Registration is closed");
			}

			if (!sudahDiTujuan && jumlahTujuan >= kapasitas) {
				throw new Error("Group is full");
			}

			if (kelompokLama.length > 0) {
				await tx.anggotaKelompok.deleteMany({
					where: {
						npm_mahasiswa: npm,
						id_kelompok: { in: kelompokLama.map((k) => k.id_kelompok) },
					},
				});
			}

			if (!sudahDiTujuan) {
				await tx.anggotaKelompok.create({ data: keanggotaan });
			}

			const jumlahSetelahPindah = [
				...kelompokLama.map((k) => ({
					id: k.id_kelompok,
					jumlah: k._count.anggotaKelompok - 1,
				})),
				{ id: groupId, jumlah: jumlahTujuan + (sudahDiTujuan ? 0 : 1) },
			];

			for (const status of ["Penuh", "Terbuka"] as const) {
				const ids = jumlahSetelahPindah
					.filter(
						(k) => (k.jumlah >= kapasitas ? "Penuh" : "Terbuka") === status,
					)
					.map((k) => k.id);

				if (ids.length > 0) {
					await tx.kelompok.updateMany({
						where: { id_kelompok: { in: ids } },
						data: { statusKelompok: status },
					});
				}
			}

			return keanggotaan;
		},
		{ isolationLevel: "Serializable" },
	);
}
