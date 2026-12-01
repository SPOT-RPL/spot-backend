import prisma from "../lib/prisma";
import bcrypt from "bcrypt";
import type { Pengguna, Prisma, Role } from "../../generated/prisma/client";

const SALT_ROUNDS = 12;

export async function getUser(email: string): Promise<Pengguna | null> {
	return await prisma.pengguna.findUnique({ where: { email: email } });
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
