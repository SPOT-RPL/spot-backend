import prisma from "../lib/prisma";
import { randomInt } from "node:crypto";
import { createUser } from "./user.ts";
import type {
	Pengguna,
	Prisma,
	PrismaClient,
	StatusPengguna,
	Student,
} from "../../generated/prisma/client.ts";
import type { StudentWhereInput } from "../../generated/prisma/models.ts";
import type { TransactionClient } from "../../generated/prisma/internal/prismaNamespace.ts";

export async function getTakenCourses(npm: string) {
	return await prisma.matakuliah.findMany({
		where: {
			kelas: {
				some: {
					pengambilanMatakuliah: {
						some: {
							npm_mahasiswa: npm,
						},
					},
				},
			},
		},
		include: {
			kelas: {
				where: {
					pengambilanMatakuliah: {
						some: { npm_mahasiswa: npm },
					},
				},
				select: {
					id_kelas: true,
					nama_kelas: true,
				},
			},
		},
	});
}
export async function getStudentsActivities(npm: string) {
	return await prisma.aktivitas.findMany({
		where: {
			pengguna: {
				is: {
					mahasiswa: {
						is: { npm },
					},
				},
			},
		},
		select: {
			id_aktivitas: true,
			jenis_aktivitas: true,
			detail: true,
			waktu: true,
		},
		orderBy: {
			waktu: "desc",
		},
	});
}

export type StudentFilter = {
	npm?: string;
	email?: string;
	UUID?: string;
};

type StudentWithName = Prisma.StudentGetPayload<{
	include: {
		pengguna: {
			select: {
				nama_lengkap: true;
			};
		};
	};
}>;

export async function getStudent(userUUID: string): Promise<Student | null>;

export async function getStudent(
	filter: StudentFilter,
	includeName?: false,
): Promise<Student | null>;

export async function getStudent(
	filter: StudentFilter,
	includeName: true,
): Promise<StudentWithName | null>;

export async function getStudent(
	input: string | StudentFilter,
	includeName?: boolean,
): Promise<Student | StudentWithName | null> {
	if (typeof input === "string") {
		const UUID = input;
		return await prisma.student.findUnique({
			where: { UUID },
		});
	}

	let filter: StudentWhereInput[] = [];
	if (input.npm) {
		filter.push({ npm: input.npm });
	}

	if (input.email) {
		filter.push({ pengguna: { email: input.email } });
	}

	if (input.UUID) {
		filter.push({ UUID: input.UUID });
	}

	return await prisma.student.findFirst({
		where: {
			OR: filter,
		},
		...(includeName && {
			include: {
				pengguna: {
					select: {
						nama_lengkap: true,
					},
				},
			},
		}),
	});
}

export async function getStudentProjects(npm: string) {
	return await prisma.tugasBesar.findMany({
		where: {
			kelas: {
				pengambilanMatakuliah: {
					some: {
						npm_mahasiswa: npm,
					},
				},
			},
		},
		select: {
			id_tubes: true,
			deskripsi: true,
			pendaftaran_akhir: true,
			status_tugas_besar: true,
			status_pendaftaran:true,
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
			},
		},
	});
}

export async function takeCourse(npm: string, classIds: number[]) {
	return await prisma.pengambilanMatakuliah.createMany({
		data: classIds.map((id: number) => ({
			npm_mahasiswa: npm,
			id_kelas: id,
		})),
	});
}

export async function isStudentEnrolled(npm: string, projectId: number) {
	const project = await prisma.tugasBesar.findFirst({
		where: {
			id_tubes: projectId,
			kelas: {
				pengambilanMatakuliah: {
					some: {
						npm_mahasiswa: npm,
					},
				},
			},
		},
		select: {
			id_tubes: true,
		},
	});

	return project !== null;
}

export async function generateStudentPassword(npm: string) {
	const chars =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
	const generatedSuffix = Array.from(
		{ length: 4 },
		() => chars[randomInt(chars.length)],
	).join("");

	return `${npm}${generatedSuffix}`;
}

export type StudentCreateInput = {
	npm: string;
	email: string;
	fullName: string;
};

export type StudentCreateReturn = Pengguna & Student;

export async function createStudent(
	data: StudentCreateInput,
	tx?: TransactionClient,
): Promise<StudentCreateReturn> {
	const { npm, email, fullName } = data;
	const password = await generateStudentPassword(npm);

	const createFunc = async (tx: TransactionClient | PrismaClient) => {
		const user = await createUser(
			{
				email,
				fullName,
				password,
				role: "Student",
			},
			tx,
		);

		const student = await tx.student.create({
			data: {
				npm,
				UUID: user.UUID,
			},
		});

		user.password = password;
		return { student, user };
	};

	const result = await (tx ? createFunc(tx) : prisma.$transaction(createFunc));

	return {
		...result.student,
		...result.user,
	};
}

export class StudentImportError extends Error {
	public failures: number[];

	constructor(failures: number[]) {
		super("Student import failed");

		this.name = "StudentImportError";
		this.failures = failures;
	}
}

export async function createStudents(
	data: StudentCreateInput[],
): Promise<StudentCreateReturn[] | number[]> {
	try {
		return await prisma.$transaction(async (tx) => {
			const failures: number[] = [];
			const students: StudentCreateReturn[] = [];

			let i = 2;
			for (const d of data) {
				try {
					await tx.$executeRaw`SAVEPOINT student_file_import`;
					students.push(await createStudent(d, tx));
					await tx.$executeRaw`RELEASE SAVEPOINT student_file_import`;
				} catch (error) {
					failures.push(i);
					await tx.$executeRaw`ROLLBACK TO SAVEPOINT student_file_import`;
					await tx.$executeRaw`RELEASE SAVEPOINT student_file_import`;
				}
				i++;
			}

			if (failures.length !== 0) {
				throw new StudentImportError(failures);
			}

			return students;
		});
	} catch (error) {
		if (error instanceof StudentImportError) {
			return error.failures;
		}

		throw error;
	}
}

export async function getAllStudent() {
	const data = await prisma.student.findMany({
		select: {
			npm: true,
			pengguna: {
				select: {
					nama_lengkap: true,
					email: true,
					timestamp: true,
					status: true,
				},
			},
		},
	});

	return data;
}

export async function deleteStudent(npm: string, UUID: string) {
	const data = await prisma.pengguna.delete({
		where: { UUID },
	});
	return data;
}

export async function studentDetail(npm: string) {
	const data = await prisma.student.findUnique({
		where: {
			npm: npm,
		},
		select: {
			npm: true,
			pengguna: {
				select: {
					nama_lengkap: true,
					email: true,
					status: true,
				},
			},
			pengambilanMatakuliah: {
				select: {
					id_kelas: true,
					kelas: {
						select: {
							nama_kelas: true,
							matakuliah: {
								select: {
									nama_mk: true,
								},
							},
						},
					},
				},
			},
		},
	});
	return data;
}

export async function updateStudent(
	nama_lengkap: string,
	npmBaru: string,
	npmLama: string,
	email: string,
	statusPengguna: StatusPengguna,
	idKelasDihapus: number[],
) {
	const deleted = await prisma.pengambilanMatakuliah.deleteMany({
		where: {
			npm_mahasiswa: npmLama,
			id_kelas: {
				in: idKelasDihapus,
			},
		},
	});

	const data = await prisma.student.update({
		where: {
			npm: npmLama,
		},
		data: {
			npm: npmBaru,
			pengguna: {
				update: {
					nama_lengkap: nama_lengkap,
					email: email,
					status: statusPengguna,
				},
			},
		},
	});

	return { data, deleted };
}
