import prisma from "../lib/prisma";
import bcrypt from "bcrypt";
import type { Pengguna } from "../../generated/prisma/client";

const SALT_ROUNDS = 12;

export async function getPengguna(email: string): Promise<Pengguna | null> {
	return await prisma.pengguna.findUnique({ where: { email: email } });
}

export async function changePenggunaPassword(UUID: string, newPassword: string): Promise<boolean> {
	const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);
	const changedRows: number = (await prisma.pengguna.updateMany({
		where: { UUID: UUID },
		data: { password: hashedPassword }
	})).count

	return changedRows > 0;
}

export async function getRecentUserActivities() {
    const data = await prisma.aktivitas.findMany({
        select: {
            jenis_aktivitas: true,
            waktu: true,
            detail: true,
            pengguna: {
                select: {
                    nama_lengkap: true
                }
            }
        }, orderBy: {
            waktu: "desc"
        }, take: 4
    });

    return data;
}

export async function getUserActivities(userUUID: string) {
    return await prisma.aktivitas.findMany({
        where: {
            userId: userUUID
        },
        select: {
            id_aktivitas: true,
            jenis_aktivitas: true,
            detail: true,
            waktu: true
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