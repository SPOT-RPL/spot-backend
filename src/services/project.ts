import prisma from "../lib/prisma.ts";

export async function getProject(projectId: number) {
	return await prisma.tugasBesar.findFirst({
		where: {
			id_tubes: projectId
		},
		include: {
			kelas: {
				include: {
					dosen: {
						select: {
							pengguna: {
								select: {
									nama_lengkap: true,
									email: true
								}
							}
						}
					}
				}
			}
		}
	});
}

export async function getProjectGroups(projectId: number) {
	const results = await prisma.kelompok.findMany({
		where: {
			id_tubes: projectId
		},
		include: {
			jadwalPresentasi: {
				include: {
					ruangan: true
				}
			},
			anggotaKelompok: {
				include: {
					mahasiswa: {
						select: {
							pengguna: {
								select: {
									nama_lengkap: true,
									email: true
								}
							}
						}
					}
				}
			}
		}
	})

	return results;
}
