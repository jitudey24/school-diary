# 05 — Database Design

**Project:** School Diary
**Status:** Draft — pending approval
**Last updated:** 2026-12-24
**Engine:** MongoDB 7.x · ODM: Mongoose 9.x

---

## 1. Conventions

- Collection names: `lowerCamelCase` plural (Mongoose default).
- All documents: `_id: ObjectId`, `createdAt`, `updatedAt` (Mongoose timestamps).
- IDs referenced across collections are stored as `ObjectId` (typed `Schema.Types.ObjectId`, `ref` set).
- Enums are enforced at the Mongoose layer **and** re-validated by Zod at the API boundary.
- Soft delete: `status: "active" | "archived" | "inactive"` — no physical deletes for academic records (ADR-005).
- `academicYear`: string label (e.g. `"2026-2027"`) pending Q-03; stored as plain field where relevant.
- **Scoping fields are query filters, not UI hints** — see §7 (security-critical).

---

## 2. Entity Relationship Diagram

```
users ──────────────┬──< sessions                     (Better Auth)
  │                 └──< accounts                     (Better Auth)
  │
  ├──1:1── teachers ──< teacherAssignments >── sections >── classes
  │                        │                   │
  │                        │                   ├──< students (currentSectionId)
  │                        │                   ├──< diaryEntries
  │                        │                   ├──< homework (Phase 2)
  │                        │                   └──< studyPlans (Phase 2)
  │                        │
  │                        └──< diaryEntries (createdBy)
  │
  ├──1:N── studentGuardianLinks >── students
  │
  ├──1:N── notifications (userId)
  │
  └──1:N── auditLogs (actorId)

students ──┬──< attendanceRecords (studentId, unique: studentId+date)
           ├──< leaveRequests (studentId)
           ├──< homeworkRecords (studentId)            (Phase 2)
           ├──< results (studentId) ──< exams
           ├──< activityEnrollments >── activities ── coordinators: teachers
           └──< plannerItems (studentId, personal)

exams ──< examSubjects >── sections
```

**Cardinality summary**

| Relationship                      | Type          | Notes                                               |
| --------------------------------- | ------------- | --------------------------------------------------- |
| user → teacher                    | 1:0..1        | Teacher role users only                             |
| user → student                    | 1:0..1        | Student role users (optional login — Q-17)          |
| user → guardian links             | 1:N           | One parent, many children (Q-15 assumed yes)        |
| class → sections                  | 1:N           | e.g. Grade 6 → 6A, 6B                               |
| section → students                | 1:N           | Student has exactly one `currentSectionId`          |
| section → class teacher           | 1:1           | Via `teacherAssignments` (`role: "classTeacher"`)   |
| section × subject → teacher       | 1:1           | Via `teacherAssignments` (`role: "subjectTeacher"`) |
| section → diaryEntry              | 1 per date    | Unique compound index                               |
| student → attendanceRecord        | 1 per date    | Unique compound index                               |
| student ↔ activity                | M:N           | Via `activityEnrollments`                           |
| exam × section × subject → result | 1 per student | Unique compound index                               |

---

## 3. Collections — Auth (owned by Better Auth)

> Managed by Better Auth's Mongo adapter. **Do not hand-edit**; listed for completeness.

### 3.1 `users`

| Field                     | Type                                                 | Notes                                    |
| ------------------------- | ---------------------------------------------------- | ---------------------------------------- |
| `_id`                     | ObjectId                                             |                                          |
| `name`                    | string                                               |                                          |
| `email`                   | string                                               | unique, lowercase                        |
| `image`                   | string?                                              |                                          |
| `role`                    | enum: `admin\|teacher\|student\|parent\|coordinator` | Application field — set by Admin         |
| `banned`                  | boolean                                              | Better Auth ban flag → session rejection |
| `emailVerified`           | boolean                                              |                                          |
| `createdAt` / `updatedAt` | Date                                                 |                                          |

### 3.2 `sessions` · 3.3 `accounts` · 3.4 `verifications`

Standard Better Auth collections (session tokens, credential accounts, verification tokens). Indexed on `token`/`userId` per Better Auth adapter defaults.

---

## 4. Collections — Domain

### 4.1 `teachers`

| Field                   | Type                 | Rules                  |
| ----------------------- | -------------------- | ---------------------- |
| `userId`                | ObjectId → users     | unique; required       |
| `employeeId`            | string               | unique                 |
| `firstName`, `lastName` | string               | required               |
| `email`                 | string               | denormalized from user |
| `phone`                 | string?              |                        |
| `subjects`              | string[]             | teaching subjects      |
| `status`                | `active \| inactive` | default `active`       |
| `joiningDate`           | Date?                |                        |

**Indexes:** `userId` unique · `employeeId` unique · `status`

### 4.2 `classes`

| Field          | Type                 | Rules                                   |
| -------------- | -------------------- | --------------------------------------- |
| `name`         | string               | e.g. "Grade 6"; unique per academicYear |
| `academicYear` | string               | e.g. "2026-2027" (Q-03)                 |
| `order`        | number               | display ordering                        |
| `status`       | `active \| archived` |                                         |

**Indexes:** unique (`name`, `academicYear`)

### 4.3 `sections`

| Field            | Type                 | Rules                         |
| ---------------- | -------------------- | ----------------------------- |
| `classId`        | ObjectId → classes   | required                      |
| `name`           | string               | e.g. "A"                      |
| `academicYear`   | string               |                               |
| `classTeacherId` | ObjectId → teachers? | one class teacher (FR-CLS-02) |
| `status`         | `active \| archived` |                               |

**Indexes:** unique (`classId`, `name`, `academicYear`) · `classTeacherId`

### 4.4 `teacherAssignments`

| Field          | Type                             | Rules                                             |
| -------------- | -------------------------------- | ------------------------------------------------- |
| `teacherId`    | ObjectId → teachers              | required                                          |
| `sectionId`    | ObjectId → sections              | required                                          |
| `subject`      | string                           | required                                          |
| `role`         | `classTeacher \| subjectTeacher` |                                                   |
| `academicYear` | string                           |                                                   |
| `active`       | boolean                          | default `true` (deactivation on teacher offboard) |

**Indexes:** unique (`teacherId`, `sectionId`, `subject`, `academicYear`) · (`sectionId`, `active`) · (`teacherId`, `active`)

> This collection is the **single source of truth for teacher section scoping** (§7.2).

### 4.5 `students`

| Field                   | Type                      | Rules                        |
| ----------------------- | ------------------------- | ---------------------------- |
| `userId`                | ObjectId → users?         | optional (Q-17)              |
| `admissionNo`           | string                    | unique (FR-STU-07)           |
| `firstName`, `lastName` | string                    | required                     |
| `dob`                   | Date?                     |                              |
| `gender`                | `male \| female \| other` |                              |
| `currentSectionId`      | ObjectId → sections       | required for active students |
| `academicYear`          | string                    |                              |
| `photoUrl`              | string?                   | FR-STU-09                    |
| `phone`                 | string?                   | student contact (optional)   |
| `address`               | string?                   |                              |
| `status`                | `active \| archived`      | default `active`             |
| `archivedAt`            | Date?                     |                              |

**Indexes:** `admissionNo` unique · `currentSectionId` · `status` · text index (`firstName`, `lastName`) for search

### 4.6 `studentGuardianLinks` ← **security-critical collection**

| Field       | Type                                    | Rules                                |
| ----------- | --------------------------------------- | ------------------------------------ |
| `userId`    | ObjectId → users                        | the parent/guardian account          |
| `studentId` | ObjectId → students                     |                                      |
| `relation`  | `father \| mother \| guardian \| other` |                                      |
| `isPrimary` | boolean                                 | default `false`                      |
| `status`    | `active \| revoked`                     | unlinking sets `revoked` (FR-STU-06) |
| `linkedBy`  | ObjectId → users                        | admin who created the link           |
| `revokedAt` | Date?                                   |                                      |

**Indexes:** unique (`userId`, `studentId`, `status` — partial, `status: "active"`) · `studentId` · (`userId`, `status`)

> **BR-01 depends on this collection.** The parent scope resolver reads `status: "active"` links **per request**. Revoked links vanish immediately.

### 4.7 `diaryEntries`

| Field            | Type                                                                     | Rules                             |
| ---------------- | ------------------------------------------------------------------------ | --------------------------------- |
| `sectionId`      | ObjectId → sections                                                      | required                          |
| `date`           | Date (date-only UTC)                                                     | required                          |
| `academicYear`   | string                                                                   |                                   |
| `items`          | array of: `{ subject, topicTaught?, notes?, homeworkRefs?: ObjectId[] }` | min 1                             |
| `generalRemarks` | string?                                                                  |                                   |
| `attachments`    | `[{ url, filename }]`                                                    |                                   |
| `status`         | `draft \| published`                                                     |                                   |
| `publishedAt`    | Date?                                                                    |                                   |
| `createdBy`      | ObjectId → users                                                         | teacher                           |
| `updatedBy`      | ObjectId → users                                                         | audited post-publish edits (Q-04) |

**Indexes:** unique (`sectionId`, `date`) · (`sectionId`, `date`, `status`) · (`createdBy`)

### 4.8 `attendanceRecords`

| Field          | Type                                   | Rules                      |
| -------------- | -------------------------------------- | -------------------------- |
| `studentId`    | ObjectId → students                    | required                   |
| `sectionId`    | ObjectId → sections                    | section at time of marking |
| `date`         | Date (date-only)                       | required                   |
| `status`       | `present \| absent \| late \| onLeave` | required                   |
| `note`         | string?                                |                            |
| `markedBy`     | ObjectId → users                       |                            |
| `markedAt`     | Date                                   |                            |
| `academicYear` | string                                 |                            |

**Indexes:** **unique (`studentId`, `date`)** ← FR-ATT-10 upsert guarantee · (`sectionId`, `date`) · (`date`)

### 4.9 `leaveRequests`

| Field           | Type                                           | Rules                      |
| --------------- | ---------------------------------------------- | -------------------------- |
| `studentId`     | ObjectId → students                            | required                   |
| `requestedBy`   | ObjectId → users                               | parent or student          |
| `type`          | `sick \| personal \| other`                    |                            |
| `fromDate`      | Date (date-only)                               | ≤ `toDate`                 |
| `toDate`        | Date (date-only)                               |                            |
| `reason`        | string                                         | min length 10              |
| `status`        | `pending \| approved \| rejected \| cancelled` | state machine (FR-LEV-02)  |
| `reviewedBy`    | ObjectId → users?                              |                            |
| `reviewComment` | string?                                        | **required when rejected** |
| `reviewedAt`    | Date?                                          |                            |
| `academicYear`  | string                                         |                            |

**Indexes:** (`studentId`, `fromDate`, `toDate`) · (`status`, `createdAt`) · (`requestedBy`)

> Overlap prevention: service queries `status ∈ [pending, approved]` and date-range overlap before insert → `409` (FR-LEV-06).

### 4.10 `homework` _(Phase 2)_

| Field          | Type                  | Rules          |
| -------------- | --------------------- | -------------- |
| `sectionId`    | ObjectId → sections   |                |
| `subject`      | string                |                |
| `title`        | string                |                |
| `description`  | string?               |                |
| `assignedDate` | Date (date-only)      |                |
| `dueDate`      | Date (date-only)      | ≥ assignedDate |
| `attachments`  | `[{ url, filename }]` |                |
| `createdBy`    | ObjectId → users      |                |
| `status`       | `active \| cancelled` |                |
| `academicYear` | string                |                |

**Indexes:** (`sectionId`, `assignedDate`) · (`sectionId`, `dueDate`)

### 4.11 `homeworkRecords` _(Phase 2)_ — per-student status

| Field        | Type                            | Rules                 |
| ------------ | ------------------------------- | --------------------- |
| `homeworkId` | ObjectId → homework             |                       |
| `studentId`  | ObjectId → students             |                       |
| `status`     | `pending \| done \| notDone`    |                       |
| `comment`    | string?                         | teacher feedback      |
| `submission` | `{ text?, url?, submittedAt? }` | only if Q-11 approves |
| `updatedBy`  | ObjectId → users                |                       |

**Indexes:** unique (`homeworkId`, `studentId`) · (`studentId`, `status`)

### 4.12 `studyPlans` _(Phase 2)_ — section planner

| Field                | Type                               | Rules              |
| -------------------- | ---------------------------------- | ------------------ |
| `sectionId`          | ObjectId → sections                |                    |
| `subject`            | string?                            |                    |
| `title`              | string                             |                    |
| `topics`             | string[]                           |                    |
| `fromDate`, `toDate` | Date                               |                    |
| `target`             | string?                            | learning objective |
| `createdBy`          | ObjectId → users                   |                    |
| `status`             | `active \| completed \| cancelled` |                    |

**Indexes:** (`sectionId`, `fromDate`)

### 4.13 `plannerItems` _(Phase 2)_ — personal student items

| Field         | Type                | Rules           |
| ------------- | ------------------- | --------------- |
| `studentId`   | ObjectId → students |                 |
| `title`       | string              |                 |
| `dueDate`     | Date                |                 |
| `completed`   | boolean             | default `false` |
| `completedAt` | Date?               |                 |

**Indexes:** (`studentId`, `dueDate`) · (`studentId`, `completed`)

### 4.14 `exams` _(Phase 2)_

| Field                  | Type                     | Rules                               |
| ---------------------- | ------------------------ | ----------------------------------- |
| `name`                 | string                   | e.g. "Unit Test 2"                  |
| `type`                 | `unit \| term \| annual` |                                     |
| `academicYear`         | string                   |                                     |
| `startDate`, `endDate` | Date                     |                                     |
| `status`               | `draft \| published`     | publish reveals results (FR-EXM-05) |
| `publishedAt`          | Date?                    |                                     |
| `gradeBands`           | `[{ min, max, grade }]`  | Admin-configured (Q-12)             |

**Indexes:** (`academicYear`, `status`)

### 4.15 `examSubjects` _(Phase 2)_

| Field       | Type                 | Rules           |
| ----------- | -------------------- | --------------- |
| `examId`    | ObjectId → exams     |                 |
| `sectionId` | ObjectId → sections  |                 |
| `subject`   | string               |                 |
| `maxMarks`  | number               | > 0             |
| `examDate`  | Date?                |                 |
| `teacherId` | ObjectId → teachers? | assigned marker |

**Indexes:** unique (`examId`, `sectionId`, `subject`)

### 4.16 `results` _(Phase 2)_

| Field           | Type                    | Rules                    |
| --------------- | ----------------------- | ------------------------ |
| `examSubjectId` | ObjectId → examSubjects |                          |
| `examId`        | ObjectId → exams        | denormalized for scoping |
| `studentId`     | ObjectId → students     |                          |
| `marks`         | number?                 | null when `isAbsent`     |
| `isAbsent`      | boolean                 | default `false`          |
| `grade`         | string?                 | computed on publish      |
| `enteredBy`     | ObjectId → users        |                          |

**Indexes:** unique (`examSubjectId`, `studentId`) · (`studentId`, `examId`)

> Visibility rule: results are returned to students/parents **only when** parent exam `status === "published"` (FR-EXM-05) — enforced in service, not frontend.

### 4.17 `activities` _(Phase 2)_

| Field           | Type                                        | Rules                 |
| --------------- | ------------------------------------------- | --------------------- |
| `name`          | string                                      |                       |
| `description`   | string?                                     |                       |
| `coordinatorId` | ObjectId → teachers                         | ownership (FR-ACT-06) |
| `schedule`      | `[{ date, startTime?, endTime?, title? }]`  | sessions              |
| `venue`         | string?                                     |                       |
| `instructor`    | string?                                     |                       |
| `capacity`      | number?                                     | null = unlimited      |
| `status`        | `draft \| active \| completed \| cancelled` |                       |
| `academicYear`  | string                                      |                       |

**Indexes:** (`coordinatorId`, `status`) · `status`

### 4.18 `activityEnrollments` _(Phase 2)_

| Field                | Type                    | Rules                              |
| -------------------- | ----------------------- | ---------------------------------- |
| `activityId`         | ObjectId → activities   |                                    |
| `studentId`          | ObjectId → students     |                                    |
| `status`             | `enrolled \| withdrawn` |                                    |
| `enrolledBy`         | ObjectId → users        |                                    |
| `achieved`           | string?                 | award/achievement note (FR-ACT-04) |
| `participationDates` | Date[]                  | session marks (FR-ACT-03)          |

**Indexes:** unique (`activityId`, `studentId`) · (`studentId`, `status`)

### 4.19 `notifications` _(Phase 2)_

| Field       | Type                                                                                                         | Rules                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| `userId`    | ObjectId → users                                                                                             | recipient (server-computed, FR-NTF-04)      |
| `type`      | `leaveDecision \| homeworkAssigned \| diaryPublished \| resultPublished \| activityEnrolled \| announcement` |                                             |
| `title`     | string                                                                                                       |                                             |
| `body`      | string                                                                                                       |                                             |
| `link`      | string?                                                                                                      | in-app route                                |
| `studentId` | ObjectId → students?                                                                                         | for parent-scoped notifications (FR-NTF-05) |
| `readAt`    | Date?                                                                                                        | null = unread                               |

**Indexes:** (`userId`, `readAt`) · (`userId`, `createdAt`)

### 4.20 `auditLogs` _(append-only)_

| Field       | Type             | Rules                                                    |
| ----------- | ---------------- | -------------------------------------------------------- |
| `actorId`   | ObjectId → users |                                                          |
| `action`    | string           | e.g. `leave.approve`, `user.roleChange`, `diary.publish` |
| `entity`    | string           | collection name                                          |
| `entityId`  | ObjectId?        |                                                          |
| `meta`      | object?          | non-sensitive diff/context                               |
| `ip`        | string?          |                                                          |
| `userAgent` | string?          |                                                          |
| `createdAt` | Date             |                                                          |

**Indexes:** (`entity`, `entityId`) · (`actorId`, `createdAt`) · `action`

### 4.21 `settings`

Single document `{ key: "school", name, timezone, weekendDays: number[], attendanceEditCutoff: "23:59", ... }` — Q-08/Q-09/Q-13 defaults live here.

---

## 5. Index & Integrity Checklist

| Rule                                                   | Enforcement                                                                                                |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| One attendance record per student+date                 | Unique index + service upsert                                                                              |
| One diary entry per section+date                       | Unique index                                                                                               |
| One enrollment per activity+student                    | Unique index                                                                                               |
| One result per examSubject+student                     | Unique index                                                                                               |
| Unique admission numbers                               | Unique index                                                                                               |
| Unique employee IDs / user links                       | Unique index                                                                                               |
| One class teacher per section                          | Service check on `teacherAssignments` + unique partial index (`sectionId`, `role: "classTeacher"`, active) |
| Leave overlap                                          | Service-level range check → `409`                                                                          |
| Referential existence (section exists, student active) | Service checks before insert (MongoDB has no FKs)                                                          |
| Guardian link uniqueness                               | Partial unique index on active links                                                                       |

---

## 6. Sample Documents

### 6.1 `attendanceRecords`

```json
{
  "_id": ObjectId("..."),
  "studentId": ObjectId("stu1"),
  "sectionId": ObjectId("sec6A"),
  "date": ISODate("2026-12-24T00:00:00Z"),
  "status": "present",
  "note": null,
  "markedBy": ObjectId("user_t2"),
  "markedAt": ISODate("2026-12-24T08:15:00Z"),
  "academicYear": "2026-2027",
  "createdAt": ISODate("2026-12-24T08:15:00Z"),
  "updatedAt": ISODate("2026-12-24T08:15:00Z")
}
```

### 6.2 `studentGuardianLinks`

```json
{
  "_id": ObjectId("..."),
  "userId": ObjectId("user_parent1"),
  "studentId": ObjectId("stu1"),
  "relation": "mother",
  "isPrimary": true,
  "status": "active",
  "linkedBy": ObjectId("user_admin1"),
  "revokedAt": null
}
```

### 6.3 `diaryEntries`

```json
{
  "_id": ObjectId("..."),
  "sectionId": ObjectId("sec6A"),
  "date": ISODate("2026-12-24T00:00:00Z"),
  "academicYear": "2026-2027",
  "items": [
    { "subject": "Mathematics", "topicTaught": "Fractions — addition", "notes": "Practice Q1–Q10", "homeworkRefs": [] },
    { "subject": "Science", "topicTaught": "Photosynthesis", "notes": "Bring a leaf sample", "homeworkRefs": [] }
  ],
  "generalRemarks": "Sports day practice tomorrow at 2 PM.",
  "attachments": [],
  "status": "published",
  "publishedAt": ISODate("2026-12-24T16:30:00Z"),
  "createdBy": ObjectId("user_t2"),
  "updatedBy": ObjectId("user_t2")
}
```

---

## 7. Query-Level Security Patterns (BR-01)

### 7.1 Parent scope resolver

```
resolveLinkedStudentIds(userId) =
  studentGuardianLinks.find({ userId, status: "active" }).distinct("studentId")
```

Called **per request** inside services for every parent-scoped operation.

### 7.2 Teacher scope resolver

```
resolveAssignedSectionIds(teacherId) =
  teacherAssignments.find({ teacherId, active: true }).distinct("sectionId")
```

### 7.3 Mandatory query shapes

| Caller  | Data                                    | Query must include                                                    |
| ------- | --------------------------------------- | --------------------------------------------------------------------- |
| parent  | attendance                              | `{ studentId: { $in: linkedIds } }`                                   |
| parent  | diary / homework / planner / studyPlans | `{ sectionId: { $in: sectionsOfLinkedChildren } }`                    |
| parent  | leave                                   | `{ studentId: { $in: linkedIds } }`                                   |
| parent  | results                                 | `{ studentId: { $in: linkedIds }, exam.status: "published" }`         |
| parent  | notifications                           | `{ userId: me, ...(studentId && { studentId: { $in: linkedIds } }) }` |
| teacher | any section write                       | `{ sectionId: { $in: assignedSectionIds } }`                          |
| student | any                                     | `{ studentId: ownId }` or `{ sectionId: ownSectionId }`               |

> **Review rule:** any new endpoint returning student data must document its query shape in `06-API-DOCUMENTATION.md` and add a parent-escape test.

---

## 8. Data Volumes & Sizing (estimate)

| Collection        | Rows/year (500 students) | Notes                           |
| ----------------- | ------------------------ | ------------------------------- |
| attendanceRecords | ~90,000                  | 180 school days × 500           |
| diaryEntries      | ~10,000                  | 20 sections × 180 days          |
| notifications     | ~50,000                  | prune read > 90 days (ops task) |
| auditLogs         | ~100,000                 | rotate quarterly (ops)          |

All primary query patterns are covered by the indexes in §5.
\n\n### 4.21 `parentRegistrationRequests`\n\nStores public guardian registration requests before an account exists. Fields: `name`, normalized `email`, `phone`, `relation`, `studentId` (nullable ObjectId → students until Admin approval), `studentCode` (submitted admission number), `status` (`pending | approved | rejected`), `reviewedBy` (ObjectId → users), `reviewedAt`, optional `rejectionReason`, optional `parentUserId`, timestamps. Never store a password or session data in this collection. Only Admins may list or review requests.\n