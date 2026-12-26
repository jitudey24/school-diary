import { Router } from "express";
import mongoose from "mongoose";
import { fromNodeHeaders } from "better-auth/node";
import { z } from "zod";
import { getAuth } from "../auth/better-auth.js";
import { authGuard } from "../../middleware/authGuard.js";
import { requireCapability } from "../../middleware/requireCapability.js";
import { validate } from "../../middleware/validate.js";
import { apiHandler } from "../../lib/apiHandler.js";
import { recordAudit, requestMeta } from "../../lib/audit.js";
import { conflict, notFound } from "../../lib/errors.js";

const relationSchema = z.enum(["father", "mother", "guardian", "other"]);
const publicRequestSchema = z.strictObject({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  phone: z.string().trim().min(7).max(32),
  relation: relationSchema,
  studentId: z.string().trim().min(1).max(64),
});
const requestIdSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) });
const approveSchema = z.strictObject({ password: z.string().min(8).max(128) });
const rejectSchema = z.strictObject({ reason: z.string().trim().max(500).optional() });

const db = () => {
  const value = mongoose.connection.db;
  if (!value) throw new Error("MongoDB is not connected");
  return value;
};
const requests = () => db().collection("parentRegistrationRequests");

export const parentRequestsRouter: Router = Router();

// Public parent request. Admission number is resolved server-side and no student
// details are returned, so the endpoint cannot be used to enumerate students.
parentRequestsRouter.post("/parent-registration-requests", validate({ body: publicRequestSchema }), apiHandler(async (req, res) => {
  const body = req.body as z.infer<typeof publicRequestSchema>;
  // Do not look up or reveal whether a submitted admission number exists here.
  const email = body.email.toLowerCase();
  const existing = await requests().findOne({
    email,
    studentCode: body.studentId,
    status: "pending",
  });
  if (existing) throw conflict("A pending request already exists for this email and Student ID.");
  await requests().insertOne({
    name: body.name,
    email,
    phone: body.phone,
    relation: body.relation,
    studentId: null,
    studentCode: body.studentId,
    status: "pending",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  res.status(201).json({ data: { status: "pending", message: "Your request was submitted. The school will verify it before activating access." } });
}));

parentRequestsRouter.get("/admin/parent-registration-requests", authGuard, requireCapability("users:manage"), apiHandler(async (_req, res) => {
  const rows = await requests().aggregate([
    { $match: { status: "pending" } },
    { $sort: { createdAt: 1 } },
    { $lookup: { from: "students", localField: "studentCode", foreignField: "admissionNo", as: "student" } },
    { $unwind: { path: "$student", preserveNullAndEmptyArrays: true } },
    { $project: {
      name: 1, email: 1, phone: 1, relation: 1, status: 1, createdAt: 1,
      studentId: 1, studentCode: 1,
      studentName: { $concat: [{ $ifNull: ["$student.firstName", ""] }, " ", { $ifNull: ["$student.lastName", ""] }] },
      admissionNo: "$student.admissionNo",
    } },
  ]).toArray();
  res.json({ data: rows.map((row) => ({ ...row, id: String(row._id), _id: undefined, studentId: String(row.studentId) })) });
}));

parentRequestsRouter.post("/admin/parent-registration-requests/:id/approve", authGuard, requireCapability("users:manage"), validate({ params: requestIdSchema, body: approveSchema }), apiHandler(async (req, res) => {
  const actor = req.user;
  if (!actor) throw new Error("authGuard did not run before parent request controller");
  const id = req.params.id as string;
  const request = await requests().findOne({ _id: new mongoose.Types.ObjectId(id), status: "pending" });
  if (!request) throw notFound("Pending parent request not found");
  const student = await db().collection("students").findOne({ admissionNo: request.studentCode, status: "active" }, { projection: { _id: 1 } });
  if (!student) throw notFound("Student record could not be verified. Check the admission number before approval.");
  const existing = await db().collection("users").findOne({ email: request.email }, { projection: { _id: 1 } });
  if (existing) throw conflict("An account already exists for this email. Resolve the existing account before approval.");

  const created = await (await getAuth()).api.createUser({
    headers: fromNodeHeaders(actor.headers),
    body: { name: request.name, email: request.email, password: (req.body as z.infer<typeof approveSchema>).password, role: "parent" },
  });
  const userId = created.id ?? created.user?.id;
  if (!userId) throw new Error("Better Auth did not return the created parent user ID");
  const createdUser = await db().collection("users").findOne(
    { _id: new mongoose.Types.ObjectId(userId) },
    { projection: { role: 1 } },
  );
  if (createdUser?.role !== "parent") {
    await db().collection("users").updateOne({ _id: new mongoose.Types.ObjectId(userId) }, { $set: { banned: true } });
    throw new Error("Parent role provisioning was not confirmed; account has been disabled.");
  }

  try {
    await db().collection("studentGuardianLinks").insertOne({
      userId: new mongoose.Types.ObjectId(userId),
      studentId: student._id,
      relation: request.relation,
      isPrimary: false,
      status: "active",
      linkedBy: new mongoose.Types.ObjectId(actor.userId),
      createdAt: new Date(),
    });
    const updated = await requests().updateOne(
      { _id: request._id, status: "pending" },
      { $set: { status: "approved", reviewedBy: new mongoose.Types.ObjectId(actor.userId), reviewedAt: new Date(), updatedAt: new Date(), parentUserId: new mongoose.Types.ObjectId(userId), studentId: student._id } },
    );
    if (updated.modifiedCount !== 1) throw conflict("This request has already been reviewed.");
  } catch (error) {
    // Do not leave a usable orphaned parent account if linking or state update fails.
    await db().collection("studentGuardianLinks").deleteMany({ userId: new mongoose.Types.ObjectId(userId), studentId: student._id });
    await db().collection("users").updateOne({ _id: new mongoose.Types.ObjectId(userId) }, { $set: { banned: true } });
    throw error;
  }

  await recordAudit({ actor, action: "parentRequest.approve", entity: "parentRegistrationRequests", entityId: id, meta: { parentUserId: userId, studentId: String(student._id) }, ...requestMeta(actor.headers) });
  res.json({ data: { status: "approved", parentUserId: userId, message: "Parent account created and linked. Share the password securely with the verified guardian." } });
}));

parentRequestsRouter.post("/admin/parent-registration-requests/:id/reject", authGuard, requireCapability("users:manage"), validate({ params: requestIdSchema, body: rejectSchema }), apiHandler(async (req, res) => {
  const actor = req.user;
  if (!actor) throw new Error("authGuard did not run before parent request controller");
  const id = req.params.id as string;
  const body = req.body as z.infer<typeof rejectSchema>;
  const result = await requests().updateOne(
    { _id: new mongoose.Types.ObjectId(id), status: "pending" },
    { $set: { status: "rejected", rejectionReason: body.reason, reviewedBy: new mongoose.Types.ObjectId(actor.userId), reviewedAt: new Date(), updatedAt: new Date() } },
  );
  if (result.modifiedCount !== 1) throw notFound("Pending parent request not found");
  await recordAudit({ actor, action: "parentRequest.reject", entity: "parentRegistrationRequests", entityId: id, meta: { reasonProvided: Boolean(body.reason) }, ...requestMeta(actor.headers) });
  res.json({ data: { status: "rejected" } });
}));
