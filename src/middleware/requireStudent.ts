import type { RequestHandler } from "express";

export const requireStudent: RequestHandler = async (req, res, next) => {
	if (req.student) {
		return next();
	}

	return res.status(401).json({ message: "Not authorized" });
}
