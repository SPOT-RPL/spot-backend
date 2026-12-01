import type { MatakuliahCreateInput } from "../../generated/prisma/models";
import prisma from "../lib/prisma";

export async function createCourse(data: MatakuliahCreateInput) {
	return await prisma.matakuliah.create({ data: data });
}
