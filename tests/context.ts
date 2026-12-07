import { PrismaClient } from "../generated/prisma/client";
import { mock } from "bun:test"

export type Context = {
	prisma: PrismaClient;
};


export const prismaMock = {
	pengguna: {
		findUnique: mock(),
		create: mock(),
		updateMany: mock(),
	},
	student: {
		findUnique: mock(),
		findFirst : mock(),
		create: mock(),
		update: mock(),
	},
	lecturer : {
		findUnique : mock(),
		findFirst : mock(),
		create : mock()
	},
	tugasBesar : {
		findFirst : mock()
	},
	pengambilanMatakuliah : {
		deleteMany : mock()
	},
	refreshToken : {
		create : mock(),
		findUnique : mock(),
		deleteMany : mock()
	}
};

mock.module("../src/lib/prisma", () => ({ default: prismaMock }));
