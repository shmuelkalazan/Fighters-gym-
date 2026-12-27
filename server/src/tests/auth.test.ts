import { test } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response, NextFunction } from "express";
import { generateToken, verifyToken } from "../services/jwtService.js";
import { createAuthenticate, createOptionalAuthenticate, RoleLookup } from "../middlewares/auth.js";
import { authorize } from "../middlewares/authorize.js";

// The JWT service reads the secret when it is called, so this is enough for the tests
process.env.JWT_SECRET = "test-secret";

/**
 * A fake database: the role each existing user has right now.
 * "demoted" logged in as an admin but was changed to a regular user afterwards;
 * "deleted" is not in the database any more.
 */
const currentRoles: Record<string, "admin" | "trainer" | "user"> = {
  abc: "admin",
  u1: "user",
  demoted: "user",
};
const fakeLookup: RoleLookup = async (userId) => currentRoles[userId] ?? null;
const authenticate = createAuthenticate(fakeLookup);
const optionalAuthenticate = createOptionalAuthenticate(fakeLookup);

/** A minimal fake of Express's response that records the status and JSON body */
const fakeResponse = () => {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(body: unknown) {
      res.body = body;
      return res;
    },
  };
  return res;
};

const fakeRequest = (authorization?: string, user?: Request["user"]) =>
  ({ headers: authorization ? { authorization } : {}, user }) as unknown as Request;

/** Run a middleware (sync or async) and report whether it called next() */
const run = async (
  middleware: (req: Request, res: Response, next: NextFunction) => unknown,
  req: Request
) => {
  const res = fakeResponse();
  let nextCalled = false;
  await middleware(req, res as unknown as Response, () => {
    nextCalled = true;
  });
  return { res, nextCalled };
};

test("a generated token can be verified and keeps the user id and role", () => {
  const token = generateToken("user-123", "trainer");
  const decoded = verifyToken(token);
  assert.equal(decoded?.userId, "user-123");
  assert.equal(decoded?.role, "trainer");
});

test("verifyToken returns null for an invalid token", () => {
  assert.equal(verifyToken("not-a-real-token"), null);
});

test("authenticate rejects a request without a token", async () => {
  const { res, nextCalled } = await run(authenticate, fakeRequest());
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test("authenticate rejects an invalid token", async () => {
  const { res, nextCalled } = await run(authenticate, fakeRequest("Bearer broken"));
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test("authenticate attaches the user for a valid token", async () => {
  const req = fakeRequest(`Bearer ${generateToken("abc", "admin")}`);
  const { nextCalled } = await run(authenticate, req);
  assert.equal(nextCalled, true);
  assert.deepEqual(req.user, { id: "abc", role: "admin" });
});

test("authenticate uses the current role from the database, not the role in the token", async () => {
  const req = fakeRequest(`Bearer ${generateToken("demoted", "admin")}`);
  const { nextCalled } = await run(authenticate, req);
  assert.equal(nextCalled, true);
  assert.deepEqual(req.user, { id: "demoted", role: "user" });
});

test("authenticate rejects the token of a deleted user", async () => {
  const req = fakeRequest(`Bearer ${generateToken("deleted", "admin")}`);
  const { res, nextCalled } = await run(authenticate, req);
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(req.user, undefined);
});

test("authenticate answers 500 when the database lookup fails", async () => {
  const failing = createAuthenticate(async () => {
    throw new Error("database down");
  });
  const { res, nextCalled } = await run(failing, fakeRequest(`Bearer ${generateToken("abc", "admin")}`));
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 500);
});

test("optionalAuthenticate lets guests through without a user", async () => {
  const req = fakeRequest();
  const { nextCalled } = await run(optionalAuthenticate, req);
  assert.equal(nextCalled, true);
  assert.equal(req.user, undefined);
});

test("optionalAuthenticate attaches the user for a valid token", async () => {
  const req = fakeRequest(`Bearer ${generateToken("u1", "user")}`);
  await run(optionalAuthenticate, req);
  assert.deepEqual(req.user, { id: "u1", role: "user" });
});

test("optionalAuthenticate uses the current role from the database", async () => {
  const req = fakeRequest(`Bearer ${generateToken("demoted", "trainer")}`);
  await run(optionalAuthenticate, req);
  assert.deepEqual(req.user, { id: "demoted", role: "user" });
});

test("optionalAuthenticate treats a deleted user as a guest", async () => {
  const req = fakeRequest(`Bearer ${generateToken("deleted", "trainer")}`);
  const { nextCalled } = await run(optionalAuthenticate, req);
  assert.equal(nextCalled, true);
  assert.equal(req.user, undefined);
});

test("authorize allows only the listed roles", async () => {
  const onlyAdmin = authorize("admin");

  assert.equal((await run(onlyAdmin, fakeRequest(undefined, { id: "1", role: "admin" }))).nextCalled, true);

  const forbidden = await run(onlyAdmin, fakeRequest(undefined, { id: "2", role: "user" }));
  assert.equal(forbidden.nextCalled, false);
  assert.equal(forbidden.res.statusCode, 403);

  const guest = await run(onlyAdmin, fakeRequest());
  assert.equal(guest.nextCalled, false);
  assert.equal(guest.res.statusCode, 401);
});
