import { type RequestHandler } from "express";
import { verifyAccessToken } from "../lib/jwt";
import { getStudent } from "../services/student";
import { getLecturer } from "../services/lecturer";
import { getAdmin } from "../services/admin";
import { getUser } from "../services/user";

export const protect: RequestHandler = async (req, res, next) => {
	try {
		const authHeader = req.headers.authorization;
		if (!authHeader?.startsWith("Bearer ")) {
			return res.status(401).json({ message: "Not authorized" });
		}

		const accessToken = authHeader.slice(7).trim();

		if (!accessToken) {
			return res.status(401).json({ message: "Not authorized" });
		}

		const decoded = await verifyAccessToken(accessToken);

		if (!decoded) {
			return res.status(401).json({ message: "Not authorized" });
		}

		req.UUID = decoded.sub;

		const user = await getUser({ UUID: req.UUID });

		if (!user) {
			return res.status(401).json({ message: "Not authorized" });
		}

		req.user = user;
		switch (user.role) {
			case "Student":
				req.role = "student";
				req.student = (await getStudent(req.UUID))!;
				break;
			case "Lecturer":
				req.role = "lecturer";
				req.lecturer = (await getLecturer(req.UUID))!;
				break;
			case "Admin":
				req.role = "admin";
				req.admin = (await getAdmin(req.UUID))!;
				break;
			default:
				return res.status(401).json({ message: "Not authorized" });
		}

		next();
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: "Internal server error" });
	}
};
