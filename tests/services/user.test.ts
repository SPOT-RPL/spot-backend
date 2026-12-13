import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { Role, StatusPengguna } from "../../generated/prisma/enums.ts";
import { prismaMock } from "../context.ts";

const mockUpdateMany = prismaMock.pengguna.updateMany;
const mockCreate = prismaMock.pengguna.create;

const { changeUserPassword, createUser } = await import("../../src/services/user.ts");

beforeEach(() => {
	mockUpdateMany.mockReset();
	mockCreate.mockReset();
});

describe("changeUserPassword()", () => {
	it("should return true when a user's password is changed", async () => {
		mockUpdateMany.mockResolvedValue({
			count: 1
		});

		const result = await changeUserPassword(
			"b106bf27-0dd7-4005-96b5-29937fa78fe6",
			"newPassword"
		);

		expect(result).toBe(true);
		expect(mockUpdateMany).toHaveBeenCalledTimes(1);
	});

	it("should return false when no password is changed", async () => {
		mockUpdateMany.mockResolvedValue({
			count: 0
		});

		const result = await changeUserPassword(
			"b106bf27-0dd7-4005-96b5-29937fa78fe6",
			"newPassword"
		);

		expect(result).toBe(false);
	});
});

describe("createUser()", () => {
	it("should create a user", async () => {
		const user = {
			UUID: "b106bf27-0dd7-4005-96b5-29937fa78fe6",
			email: "johnsmith@example.com",
			password: "john",
			nama_lengkap: "John Smith",
			status: "Aktif" as StatusPengguna,
			timestamp: new Date(),
			role: "Student" as Role
		};

		mockCreate.mockResolvedValue(user);

		const result = await createUser(
			{
				email: "john@example.com",
				password : "john",
				fullName: "John Smith",
				role : "Student"
			}
		);

		expect(result).toEqual(user);

		expect(mockCreate).toHaveBeenCalledTimes(1);

		const callArgs = mockCreate.mock.calls[0]![0];

		expect(callArgs.data.email).toBe("john@example.com");
		expect(callArgs.data.role).toBe("Student");
		expect(callArgs.data.password).not.toBe("john");
	});
});
