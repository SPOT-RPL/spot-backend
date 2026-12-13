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
		findMany : mock(),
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
		findFirst : mock(),
		count : mock(),
		create : mock(),
		update : mock()
	},
	kelompok : {
		findFirst : mock(),
		findMany : mock(),
		update : mock(),
		updateMany : mock(),
		createMany : mock(),
		deleteMany : mock()
	},
	matakuliah : {
		count : mock(),
		create : mock(),
		update : mock(),
	},
	kelas : {
		findFirst : mock(),
	},
	anggotaKelompok : {
		create : mock(),
		createMany : mock(),
		deleteMany : mock(),
		findMany : mock(),
	},
	pengambilanMatakuliah : {
		deleteMany : mock()
	},
	refreshToken : {
		create : mock(),
		findUnique : mock(),
		deleteMany : mock()
	},
	lecturerReport : {
		findUnique : mock(),
		update : mock(),
	},
	jadwalUjian : {
		findFirst : mock(),
		findUnique : mock(),
		update : mock(),
		create : mock(),
	},
	jadwalPresentasi : {
		count : mock(),
		findFirst : mock(),
		findMany : mock(),
		create : mock(),
		update : mock(),
		delete : mock(),
	},
	jadwalKuliah : {
		findFirst : mock(),
		deleteMany : mock()
	},
	$transaction : mock((fn : any) => fn(prismaMock)),
	$executeRaw : mock(),
};

mock.module("../src/lib/prisma", () => ({ default: prismaMock }));
