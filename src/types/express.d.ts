import type { Admin, Student, Lecturer, Pengguna } from "../../generated/prisma/client";

declare global {
    namespace Express {
        interface Request {
            UUID?: string;
			user?: Pengguna;
			role?: "student" | "lecturer" | "admin";
			student?: Student,
			lecturer?: Lecturer,
			admin?: Admin
        }
    }
}

export {};
