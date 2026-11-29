import prisma from "../lib/prisma.ts";

export async function getGroups(projectId: number) {
	return await prisma.tugasBesar.findMany({
		where: {
			id_tubes: projectId
		},
		include: {
			kelas:{
				include:{
					nama_kelas:true,
			    	dosen:{
						include:{
							pengguna:{
								select:{
									nama_lengkap:true,
								}
							}
						}
					}
				}
			},
			kelompok: {
				include: {
					jadwalPresentasi: true,
					anggotaKelompok: true
				}
			}
		}
	})
}
