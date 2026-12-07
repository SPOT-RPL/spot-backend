import type { RequestHandler } from "express";

export const requireRole = (role: string) => {
	const middleware: RequestHandler = async (req, res, next) => {
		return req.role === role
			? next()
			: res.status(401).json({ message: "Not authorized" });
	};

	return middleware;
};
