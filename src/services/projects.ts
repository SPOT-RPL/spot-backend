import type { Admin, Dosen, Mahasiswa } from "../../generated/prisma/client.ts";
import prisma from "../lib/prisma.ts";
import { isStudentEnrolled } from "./mahasiswa.ts";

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

export async function canAccess(projectId: number, student?: Mahasiswa, lecturer?: Dosen, admin?: Admin) {
	const [studentAccess, lecturerAccess] = await Promise.all([
		student ? isStudentEnrolled(student?.npm, projectId) : false,
		lecturer ? 
	]);



}
