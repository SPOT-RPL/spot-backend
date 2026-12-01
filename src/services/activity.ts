import type { AktivitasCreateInput } from "../../generated/prisma/models";
import prisma from "../lib/prisma"

export const createActivity = async (data: AktivitasCreateInput) => {
	return await prisma.aktivitas.create({ data });
}
