import prisma from "../lib/prisma.ts";
import { randomInt } from "node:crypto";
import { createUser } from "./user.ts";
import type { Student } from "../../generated/prisma/client.ts";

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

export type StudentFilter = {
	npm?: string,
	email?: string,
	userUUID?: string
}

export async function getStudent(userUUID: string): Promise<Student | null>;
export async function getStudent(filter: StudentFilter): Promise<Student | null>;
export async function getStudent(input: string | StudentFilter): Promise<Student | null> {
	if (typeof input === "string") {
		const userUUID = input;
		return await prisma.student.findUnique({
			where: {
				UUID: userUUID
			}
		});
	}

	const filter = input;
	const compiledFilter = Object.entries(filter).map(([key, value]) => ({
		[key]: value
	}));

	return await prisma.student.findFirst({
		where: {
			OR: compiledFilter
		}
	});
}

export async function getAllTubesMatakuliah(npm: string) {
	const data = await prisma.tugasBesar.findMany({
		where: {
			kelas: {
				pengambilanMatakuliah: {
					some: {
						npm_mahasiswa: npm
					}
				}
			}
		}, include: {
			kelas: {
				include: {
					matakuliah: true,
					dosen: {
						include: {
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
					jadwalKuliah: true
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
			kelas: {
				select: {
    				nama_kelas: true,
					matakuliah: {
						select: {
							nama_mk: true,
							jadwalUjian: {
								include: {
									ruangan: true,
								},
							}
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
				include: {
					matakuliah: true,
					dosen: {
						include: {
							pengguna: {
								select: {
									nama_lengkap: true,
								},
							},
						},
					},
				},
			}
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

export type StudentCreateInput = {
	npm: string,
	email: string,
	fullName: string
}
export async function createStudent(data: StudentCreateInput) {
	const { npm, email, fullName } = data;

	const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
	const generatedSuffix = Array.from({ length: 4 }, () => chars[randomInt(chars.length)]).join("");
	const generatedPassword = `${npm}${generatedSuffix}`;

	const user = await createUser({ email, nama_lengkap: fullName }, generatedPassword, "Student");

	const student = await prisma.student.create({
		data: {
			npm,
			UUID: user.UUID
		}
	});

	user.password = generatedPassword;

	return {
		...student,
		...user
	};
}
