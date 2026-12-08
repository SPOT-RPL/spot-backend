import express, { type Request, type Response } from "express";
import { getUser, changeUserPassword } from "../services/user";
import {
	generateAccessToken,
	generateRefreshToken,
	verifyRefreshToken,
} from "../lib/jwt";
import { protect } from "../middleware/protect";
import {
	deleteRefreshToken,
	findActiveRefreshToken,
	registerRefreshToken,
} from "../services/refreshToken";
import { createActivity } from "../services/activity";

const router = express.Router();

router.post("/login", async (req: Request, res: Response) => {
	const { email, password } = req.body;
	const user = await getUser({ email: email });

	if (!user || !(await Bun.password.verify(password, user?.password))) {
		return res.status(401).json({
			message: `Invalid email or password: ${user?.password}`,
		});
	}

	const accessToken = await generateAccessToken(user.UUID);
	const refreshToken = await generateRefreshToken(user.UUID);

	if (!(await registerRefreshToken(refreshToken))) {
		return res.status(500).json({
			message: "Failed to store refresh token",
		});
	}

	await createActivity({
		userUUID: user.UUID,
		type: "Logged In",
		detail: `${user.email} logged in at ${req.ip}`,
	});

	return res.status(200).json({
		accessToken: accessToken,
		refreshToken: refreshToken,
	});
});

router.post("/logout", protect, async (req: Request, res: Response) => {
	const { refreshToken } = req.body;

	try {
		const payload = await verifyRefreshToken(refreshToken);
		const userUUID = payload.sub;

		const foundRefreshToken = await findActiveRefreshToken(refreshToken);
		if (!foundRefreshToken || foundRefreshToken.userUUID !== userUUID) {
			return res.status(401).json({
				message: "Invalid or expired refresh token",
			});
		}

		if (!(await deleteRefreshToken(foundRefreshToken))) {
			return res.status(500).json({
				message: "Internal server error",
			});
		}

		await createActivity({
			userUUID: req.UUID!,
			type: "Logged Out",
			detail: `${req.user!.email} logged out from ${req.ip}`,
		});

		return res.sendStatus(200);
	} catch {
		return res.status(401).json({
			message: "Invalid refresh token",
		});
	}
});

router.post("/refresh", async (req: Request, res: Response) => {
	try {
		const { refreshToken } = req.body;
		const payload = await verifyRefreshToken(refreshToken);
		const userUUID = payload.sub;

		const foundRefreshToken = await findActiveRefreshToken(refreshToken);
		if (!foundRefreshToken || foundRefreshToken.userUUID !== userUUID) {
			return res.status(401).json({
				message: "Invalid or expired refresh token",
			});
		}

		if (!(await deleteRefreshToken(foundRefreshToken))) {
			return res.status(500).json({
				message: "Failed to remove refresh token",
			});
		}

		const newAccessToken = await generateAccessToken(userUUID);
		const newRefreshToken = await generateRefreshToken(userUUID);

		if (!registerRefreshToken(newRefreshToken)) {
			return res.status(500).json({
				message: "Failed to store refresh token",
			});
		}

		return res.status(200).json({
			accessToken: newAccessToken,
			refreshToken: newRefreshToken,
		});
	} catch {
		return res.status(401).json({
			message: "Invalid refresh token",
		});
	}
});

router.post(
	"/change-password",
	protect,
	async (req: Request, res: Response) => {
		const UUID = req.UUID!;
		const { password } = req.body;

		if (await changeUserPassword(UUID, password)) {
			await createActivity({
				userUUID: req.UUID!,
				type: "Changed Password",
				detail: `${req.user!.email} changed their password from ${req.ip}`,
			});

			return res.sendStatus(204);
		} else {
			return res.sendStatus(404);
		}
	},
);

export default router;
