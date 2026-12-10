import prisma from "../lib/prisma";
import bcrypt from "bcrypt";
import type {
	Pengguna,
	Prisma,
	PrismaClient,
	Role,
} from "../../generated/prisma/client";
import { password } from "bun";

const SALT_ROUNDS = 12;

export type UserFilter = {
	UUID?: string;
	email?: string;
};

export async function getUser(filter: UserFilter): Promise<Pengguna | null> {
	if (filter.email) {
		return await prisma.pengguna.findUnique({ where: { email: filter.email } });
	}

	if (filter.UUID) {
		return await prisma.pengguna.findUnique({ where: { UUID: filter.UUID } });
	}

	return null;
}

export type CreateUserInput = {
	email: string;
	password: string;
	fullName: string;
	role: Role;
};

export async function createUser(
	input: CreateUserInput,
	tx: Prisma.TransactionClient | PrismaClient = prisma,
) {
	const hashedPassword = await Bun.password.hash(input.password, {	
		algorithm: "bcrypt",
		cost: 12,
	});

	return await tx.pengguna.create({
		data : {
			email : input.email,
			nama_lengkap : input.fullName,
			password : hashedPassword,
			role : input.role,
		},
	});
}

export async function getUserActivities(userUUID: string) {
	return await prisma.aktivitas.findMany({
		where: {
			userId: userUUID,
		},
		include: {
			pengguna: {
				select: {
					nama_lengkap: true,
					email: true,
				},
			},
		},
		orderBy: {
			waktu: "desc",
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
					email: true,
				},
			},
		},
		orderBy: {
			waktu: "desc",
		},
	});

	return data;
}

export async function changeUserPassword(
	UUID: string,
	newPassword: string,
): Promise<boolean> {
	const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);
	const changedRows: number = (
		await prisma.pengguna.updateMany({
			where: { UUID: UUID },
			data: { password: hashedPassword },
		})
	).count;

	return changedRows > 0;
}
