import { test } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";
import mongoose from "mongoose";
import { AppError, sendError } from "../utils/appError.js";
import {
  pickLessonFields,
  canSeeStudentDetails,
  hideStudentDetails,
} from "../controllers/lessonController.js";

const fakeResponse = () => {
  const res = {
    statusCode: 200,
    body: undefined as { message?: string } | undefined,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(body: { message?: string }) {
      res.body = body;
      return res;
    },
  };
  return res;
};

const send = (error: unknown) => {
  const res = fakeResponse();
  sendError(res as unknown as Response, error, "Something failed");
  return res;
};

/* ---------- sendError ---------- */

test("sendError uses the status and message of an AppError", () => {
  const res = send(new AppError("Lesson capacity is full", 400));
  assert.equal(res.statusCode, 400);
  assert.equal(res.body?.message, "Lesson capacity is full");
});

test("sendError turns a Mongoose validation error into 400", () => {
  const error = new mongoose.Error.ValidationError();
  error.addError(
    "startTime",
    new mongoose.Error.ValidatorError({ message: "Start time must be in HH:mm format", path: "startTime" })
  );
  const res = send(error);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body?.message, "Start time must be in HH:mm format");
});

test("sendError turns a duplicate key error into 409", () => {
  const res = send({ code: 11000 });
  assert.equal(res.statusCode, 409);
});

test("sendError hides unknown errors behind a generic 500", () => {
  const originalConsoleError = console.error;
  console.error = () => {}; // keep the test output clean
  try {
    const res = send(new Error("database password is hunter2"));
    assert.equal(res.statusCode, 500);
    assert.equal(res.body?.message, "Something failed");
    assert.deepEqual(Object.keys(res.body ?? {}), ["message"]);
  } finally {
    console.error = originalConsoleError;
  }
});

/* ---------- Lesson helpers ---------- */

test("pickLessonFields keeps only the fields a trainer may set", () => {
  const picked = pickLessonFields({
    title: "Boxing",
    startTime: "18:00",
    maxParticipants: 10,
    coachId: "someone-else",
    students: ["x", "y"],
    coachName: "Fake coach",
  });
  assert.deepEqual(picked, { title: "Boxing", startTime: "18:00", maxParticipants: 10 });
});

test("only trainers and admins may see student details", () => {
  const asRole = (role?: "user" | "trainer" | "admin") =>
    ({ user: role ? { id: "1", role } : undefined }) as unknown as Request;
  assert.equal(canSeeStudentDetails(asRole("admin")), true);
  assert.equal(canSeeStudentDetails(asRole("trainer")), true);
  assert.equal(canSeeStudentDetails(asRole("user")), false);
  assert.equal(canSeeStudentDetails(asRole()), false);
});

test("hideStudentDetails keeps the student ids but removes names and emails", () => {
  const lesson = {
    title: "Krav Maga",
    students: [
      { _id: "s1", name: "Dana", email: "dana@gym.com" },
      { _id: "s2", name: "Avi", email: "avi@gym.com" },
    ],
  };
  const hidden = hideStudentDetails(lesson);
  assert.equal(hidden.title, "Krav Maga");
  assert.deepEqual(hidden.students, [{ _id: "s1" }, { _id: "s2" }]);
});
