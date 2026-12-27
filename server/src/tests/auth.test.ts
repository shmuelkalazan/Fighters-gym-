import { test } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response, NextFunction } from "express";
import { generateToken, verifyToken } from "../services/jwtService.js";
import { authenticate, optionalAuthenticate } from "../middlewares/auth.js";
import { authorize } from "../middlewares/authorize.js";

// The JWT service reads the secret when it is called, so this is enough for the tests
process.env.JWT_SECRET = "test-secret";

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

/** Run a middleware and report whether it called next() */
const run = (
  middleware: (req: Request, res: Response, next: NextFunction) => unknown,
  req: Request
) => {
  const res = fakeResponse();
  let nextCalled = false;
  middleware(req, res as unknown as Response, () => {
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

test("authenticate rejects a request without a token", () => {
  const { res, nextCalled } = run(authenticate, fakeRequest());
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test("authenticate rejects an invalid token", () => {
  const { res, nextCalled } = run(authenticate, fakeRequest("Bearer broken"));
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test("authenticate attaches the user for a valid token", () => {
  const req = fakeRequest(`Bearer ${generateToken("abc", "admin")}`);
  const { nextCalled } = run(authenticate, req);
  assert.equal(nextCalled, true);
  assert.deepEqual(req.user, { id: "abc", role: "admin" });
});

test("optionalAuthenticate lets guests through without a user", () => {
  const req = fakeRequest();
  const { nextCalled } = run(optionalAuthenticate, req);
  assert.equal(nextCalled, true);
  assert.equal(req.user, undefined);
});

test("optionalAuthenticate attaches the user for a valid token", () => {
  const req = fakeRequest(`Bearer ${generateToken("u1", "user")}`);
  run(optionalAuthenticate, req);
  assert.deepEqual(req.user, { id: "u1", role: "user" });
});

test("authorize allows only the listed roles", () => {
  const onlyAdmin = authorize("admin");

  assert.equal(run(onlyAdmin, fakeRequest(undefined, { id: "1", role: "admin" })).nextCalled, true);

  const forbidden = run(onlyAdmin, fakeRequest(undefined, { id: "2", role: "user" }));
  assert.equal(forbidden.nextCalled, false);
  assert.equal(forbidden.res.statusCode, 403);

  const guest = run(onlyAdmin, fakeRequest());
  assert.equal(guest.nextCalled, false);
  assert.equal(guest.res.statusCode, 401);
});
