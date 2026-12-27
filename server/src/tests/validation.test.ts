import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validateName,
  validateEmail,
  validatePassword,
  getLessonStart,
} from "../utils/validation.js";
import { AppError } from "../utils/appError.js";

const isBadRequest = (error: unknown) => error instanceof AppError && error.status === 400;

test("validateName trims and rejects empty names", () => {
  assert.equal(validateName("  Dana  "), "Dana");
  assert.throws(() => validateName("   "), isBadRequest);
  assert.throws(() => validateName(undefined), isBadRequest);
  assert.throws(() => validateName(42), isBadRequest);
});

test("validateEmail normalizes valid emails and rejects invalid ones", () => {
  assert.equal(validateEmail("  User1@Gym.COM "), "user1@gym.com");
  assert.throws(() => validateEmail("not-an-email"), isBadRequest);
  assert.throws(() => validateEmail("a@b"), isBadRequest);
  assert.throws(() => validateEmail(""), isBadRequest);
  assert.throws(() => validateEmail(null), isBadRequest);
});

test("validatePassword requires at least 6 characters", () => {
  assert.equal(validatePassword("123456"), "123456");
  assert.throws(() => validatePassword("12345"), isBadRequest);
  assert.throws(() => validatePassword(""), isBadRequest);
  assert.throws(() => validatePassword(123456), isBadRequest);
});

test("getLessonStart combines the date with the start time", () => {
  const start = getLessonStart({ date: new Date(2026, 0, 15), startTime: "18:30" });
  assert.equal(start.getFullYear(), 2026);
  assert.equal(start.getMonth(), 0);
  assert.equal(start.getDate(), 15);
  assert.equal(start.getHours(), 18);
  assert.equal(start.getMinutes(), 30);
});

test("getLessonStart uses midnight when there is no start time", () => {
  const start = getLessonStart({ date: new Date(2026, 0, 15, 9, 45) });
  assert.equal(start.getHours(), 0);
  assert.equal(start.getMinutes(), 0);
});
