import { type RequestHandler } from "express";
import { getStudent } from "../services/mahasiswa";
import { getLecturer } from "../services/lecturer";
import { getAdmin } from "../services/admin";

export const protect: RequestHandler = async (req, res, next) => {
	try {
		const [student, lecturer, admin] = await Promise.all([
			getStudent(req.UUID!),
			getLecturer(req.UUID!),
			getAdmin(req.UUID!)
		]);

		if (student) {
			req.role = "student";
			req.student = student;
		} else if (lecturer) {
			req.role = "lecturer";
			req.lecturer = lecturer;
		} else if (admin) {
			req.role = "admin";
			req.admin = admin;
		} else {
			return res.status(401).json({ message: "Not authorized" });
		}

		next();
	} catch (error) {
		return res.status(500).json({ message: "Internal server error" });
	}
};
