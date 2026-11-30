import prisma from "../lib/prisma.ts";

export async function getAllCourses() {
    return await prisma.matakuliah.findMany({
        include: {
            kelas: {}
        }
    });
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

export async function getStudent(userUUID: string) {
	return await prisma.student.findUnique({
		where: {
			UUID: userUUID
		}
	})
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

export async function getClassSchedule(npm: string) {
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
					jadwalKuliah: {
						select:{
							hari:true,
							jam_mulai:true,
							jam_akhir:true,
							ruangan:{
								select:{
									nama_ruangan:true,
								}
							}
						}
					}
				}
			}
		}
	})
}

export async function getExamSchedule(npm: string) {
	return await prisma.pengambilanMatakuliah.findMany({
		where: {
			npm_mahasiswa: npm
		},
		select: {
			tanggal:true,
			jam_mulai:true,
			jam_akhir:true,
			ruangan:{
				select:{
					nama_ruangan:true,
				}
			},
			kelas: {
				select: {
					matakuliah: {
						select: {
							nama_mk: true,
							jadwalUjian: true
						}
					}
				}
			}
		}
	})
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
			id_tubes:true,
			deskripsi: true,
			statusPendaftaran:true,
			kelas: {
				select: {
					dosen: {
						select: {
							pengguna: {
								select:{
									nama_lengkap:true,
								}
							}
						}
					}
				}
			}
		}
	});
	// return await prisma.tugasBesar.findMany({
	// 	where: {
	// 		id_tubes:
	// 		kelas: {
	// 			pengambilanMatakuliah: {
	// 				some: { npm_mahasiswa: npm },
	// 			},
	// 		},
	// 	},
	// 	select: {
	// 		id_tubes:true,
	// 		deskripsi: true,
	// 		statusPendaftaran: true,
	// 		kelas: {
	// 			select: {
	// 				matakuliah: {
	// 					select: { nama_mk: true },
	// 				},
	// 				dosen: {
	// 					select: {
	// 						pengguna: {
	// 							select: { nama_lengkap: true },
	// 						},
	// 					},
	// 				},
	// 			},
	// 		},
	// 		kelompok:{
	// 			select:{
	// 				id_kelompok:true,
    //                 statusKelompok:true,
	// 				anggota_Kelompok:{
	// 					select:{
	// 						npm_mahasiswa: true,
	// 						mahasiswa:{
	// 							select:{
	// 								pengguna:{
	// 									select:{
	// 										nama_lengkap: true
	// 									}
	// 								}
	// 							}
	// 						}
	// 					}
	// 				}
	// 			}
	// 		}
	// 	},
	// });
}
export async function getGroupDetail(npm: string, projectId: number) {
	return prisma.tugasBesar.findFirst({
		where: {
			id_tubes: projectId,
			kelas: {
				pengambilanMatakuliah: {
					some: { npm_mahasiswa: npm },
				},
			},
		},
		select: {
			id_tubes: true,
			id_kelas: true,
			deskripsi: true,
			jumlah_kel: true,
			maksimal_kel: true,
			pendaftaran_mulai: true,
			pendaftaran_akhir: true,
			statusPendaftaran: true,
			kelas: {
				select: {
					nama_kelas: true,
					matakuliah: {
						select: {
							nama_mk: true
						},
					},
					dosen: {
						select: {
							pengguna: {
								select: { nama_lengkap: true },
							},
						},
					},
				},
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
										select: { nama_lengkap: true },
									},
								},
							},
						},
					},
				},
			},
		},
	});
}
export async function takeCourse(npm: string, classIds: number[]) {
	return await prisma.pengambilanMatakuliah.createMany({
		data: classIds.map((id: number) => ({
			npm_mahasiswa: npm,
			id_kelas: id
		}))
	});
}

export async function joinGroup(npm: string, groupId: number) {
	return await prisma.anggotaKelompok.create({
		data: {
			npm_mahasiswa: npm,
			id_kelompok: groupId
		}
	});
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
