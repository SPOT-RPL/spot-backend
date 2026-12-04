import prisma from "../lib/prisma";
import bcrypt from "bcrypt";
import type { Pengguna, Prisma, Role } from "../../generated/prisma/client";

const SALT_ROUNDS = 12;

export type UserFilter = {
	UUID?: string,
	email?: string
}

export async function getUser(filter: UserFilter): Promise<Pengguna | null> {
	if (filter.email) {
		return await prisma.pengguna.findUnique({ where: { email: filter.email } });
	}

	if (filter.UUID) {
		return await prisma.pengguna.findUnique({ where: { UUID: filter.UUID }});
	}

	return null;
}
export async function getUserByUUID(uuid: string): Promise<Pengguna | null> {
	return await prisma.pengguna.findUnique({where: {UUID: uuid} });
}
export async function changeUserPassword(UUID: string, newPassword: string): Promise<boolean> {
	const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);
	const changedRows: number = (await prisma.pengguna.updateMany({
		where: { UUID: UUID },
		data: { password: hashedPassword }
	})).count

	return changedRows > 0;
}

export type UserCreateInput = Omit<Prisma.PenggunaCreateInput, "password" | "role">
export async function createUser(data: UserCreateInput, password: string, role: Role) {
	const hashedPassword = await Bun.password.hash(password, { algorithm: "bcrypt", cost: 12 });

	return await prisma.pengguna.create({
		data: {
			...data,
			password: hashedPassword,
			role
		}
	})
}

export async function getUserActivities(userUUID: string) {
    return await prisma.aktivitas.findMany({
        where: {
            userId: userUUID
        },
		include: {
			pengguna: {
				select: {
					nama_lengkap: true,
					email: true
				}
			}
		},
        orderBy: {
            waktu: "desc"
        },
    });
}

export async function getAllUserActivity() {
    const data = await prisma.aktivitas.findMany({
        select: {
            id_aktivitas: true,
            jenis_aktivitas: true,
            detail: true,
            waktu: true,
            pengguna: {
                select: {
                    nama_lengkap: true,
                    email: true
                }
            }
        },
        orderBy: {
            waktu: "desc"
        }
    });

    return data;
}
