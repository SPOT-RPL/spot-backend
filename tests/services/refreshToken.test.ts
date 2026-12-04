import { beforeEach, describe, expect, it, mock } from "bun:test";

const prismaMock = {
	refreshToken: {
		create: mock(),
		findUnique: mock(),
		deleteMany: mock(),
	},
};

const verifyRefreshTokenMock = mock();

mock.module("../../src/lib/prisma", () => ({
	default: prismaMock,
}));

mock.module("../../src/lib/jwt", () => ({
	verifyRefreshToken: verifyRefreshTokenMock,
}));

const {
	registerRefreshToken,
	findActiveRefreshToken,
	deleteRefreshToken,
} = await import("../../src/services/refreshToken.ts");

const refreshToken = "test-token";

const tokenHash = Bun.CryptoHasher.hash(
	"sha256",
	refreshToken,
	"hex",
);

beforeEach(() => {
	prismaMock.refreshToken.create.mockReset();
	prismaMock.refreshToken.findUnique.mockReset();
	prismaMock.refreshToken.deleteMany.mockReset();

	verifyRefreshTokenMock.mockReset();
});

describe("registerRefreshToken", () => {
	it("should register a refresh token successfully", async () => {
		const payload = {
			sub: "87516137-7714-46aa-a6ef-0d1fe06cbe3f",
			exp: 1000000000,
		};

		verifyRefreshTokenMock.mockResolvedValue(payload);
		prismaMock.refreshToken.create.mockResolvedValue({});

		const result = await registerRefreshToken(refreshToken);

		expect(result).toBe(true);

		expect(verifyRefreshTokenMock).toHaveBeenCalledWith(
			refreshToken,
		);

		expect(prismaMock.refreshToken.create).toHaveBeenCalledWith({
			data: {
				userUUID: "87516137-7714-46aa-a6ef-0d1fe06cbe3f",
				tokenHash,
				expiresAt: new Date(payload.exp * 1000),
			},
		});
	});

	it("should return false if database creation fails", async () => {
		verifyRefreshTokenMock.mockResolvedValue({
			sub: "user-uuid",
			exp: 1893456000,
		});

		prismaMock.refreshToken.create.mockRejectedValue(
			new Error("Database error"),
		);

		const result = await registerRefreshToken(refreshToken);

		expect(result).toBe(false);
	});

	it("should propagate errors if refresh token verification fails", async () => {
		verifyRefreshTokenMock.mockRejectedValue(
			new Error("Invalid refresh token"),
		);

		await expect(
			registerRefreshToken(refreshToken),
		).rejects.toThrow("Invalid refresh token");

		expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
	});
});

// ==========================================
// findActiveRefreshToken
// ==========================================

describe("findActiveRefreshToken", () => {
	it("should find an active refresh token", async () => {
		const storedToken = {
			id: 1,
			userUUID: "user-uuid",
			tokenHash,
			expiresAt: new Date(Date.now() + 3600000),
		};

		prismaMock.refreshToken.findUnique.mockResolvedValue(
			storedToken,
		);

		const result = await findActiveRefreshToken(refreshToken);

		expect(result).toEqual(storedToken);

		expect(prismaMock.refreshToken.findUnique).toHaveBeenCalledTimes(1);

		const query = prismaMock.refreshToken.findUnique.mock.calls[0][0];

		expect(query.where.tokenHash).toBe(tokenHash);
		expect(query.where.expiresAt.gt).toBeInstanceOf(Date);
		expect(query.where.expiresAt.gt.getTime()).toBeLessThanOrEqual(
			Date.now(),
		);
	});

	it("should return null if no active token exists", async () => {
		prismaMock.refreshToken.findUnique.mockResolvedValue(null);

		const result = await findActiveRefreshToken(refreshToken);

		expect(result).toBeNull();
	});

	it("should hash the provided refresh token using SHA-256", async () => {
		prismaMock.refreshToken.findUnique.mockResolvedValue(null);

		await findActiveRefreshToken(refreshToken);

		const query = prismaMock.refreshToken.findUnique.mock.calls[0][0];

		expect(query.where.tokenHash).toBe(
			Bun.CryptoHasher.hash("sha256", refreshToken, "hex"),
		);
	});
});

// ==========================================
// deleteRefreshToken
// ==========================================

describe("deleteRefreshToken", () => {
	const storedToken = {
		id: 1,
		userUUID: "user-uuid",
		tokenHash: "stored-token-hash",
		expiresAt: new Date(Date.now() + 3600000),
	};

	it("should return true if a token was deleted", async () => {
		prismaMock.refreshToken.deleteMany.mockResolvedValue({
			count: 1,
		});

		const result = await deleteRefreshToken(storedToken);

		expect(result).toBe(true);

		expect(prismaMock.refreshToken.deleteMany).toHaveBeenCalledWith({
			where: {
				tokenHash: "stored-token-hash",
			},
		});
	});

	it("should return false if no token was deleted", async () => {
		prismaMock.refreshToken.deleteMany.mockResolvedValue({
			count: 0,
		});

		const result = await deleteRefreshToken(storedToken);

		expect(result).toBe(false);
	});

	it("should return true if multiple records were deleted", async () => {
		prismaMock.refreshToken.deleteMany.mockResolvedValue({
			count: 2,
		});

		const result = await deleteRefreshToken(storedToken);

		expect(result).toBe(true);
	});
});
