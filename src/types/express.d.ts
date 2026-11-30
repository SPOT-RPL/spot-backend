import type { Admin, Dosen, Mahasiswa } from "../../generated/prisma/client";

declare global {
    namespace Express {
        interface Request {
            UUID?: string;
			role?: "student" | "lecturer" | "admin";
			student?: Mahasiswa,
			lecturer?: Dosen,
			admin?: Admin
        }
    }
}

export {};
