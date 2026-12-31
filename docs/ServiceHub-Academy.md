# ServiceHub | Course booking and group management

Project 1 · Task 1 · Education center · Planning draft 0.2

## 1. What are we building?

Students compare groups for a course, choose a timetable that fits and reserve one seat. The education center gets an up-to-date class list without copying names between messages and spreadsheets.

### The client brief

**Orbit Academy** is a fictional training center in Cairo. A student messages the office asking for an evening JavaScript class. Two coordinators see one place left and both promise it to someone. The center needs a single place to manage schedules, fees and enrollment.

**The key distinction.** A course describes what students learn. A group is one offering of that course, with a teacher, a room and a seat limit. A class meeting is a dated lesson. One enrollment covers every meeting in the chosen group.

### Example catalog · January 2027

| Group | Course and Cairo timetable | Confirmed seats and full fee |
| --- | --- | --- |
| JS-A | JavaScript Basics, Sat and Mon, 10:00-12:00 | 12 of 12 · EGP 1,200 · Full |
| JS-B | JavaScript Basics, Sat and Mon, 18:00-20:00 | 11 of 12 · EGP 1,200 · 1 left |
| SQL-A | SQL Essentials, Mon and Wed, 17:00-19:00 | 6 of 10 · EGP 900 · 4 left |

Use 1 January 2027 as the demo date. Salma teaches both JavaScript groups in Lab 1 on 9, 11, 16 and 18 January. Omar teaches SQL in Lab 2 on 11, 13, 18 and 20 January. All examples use fictional data.

### First end-to-end demonstration

1. **Explore.** Nour compares both JavaScript groups, sees the full morning group and opens the evening timetable.
2. **Enroll.** She signs in, reviews all four dates and the total fee, then reserves the last seat in JS-B. Her timetable gains four lessons.
3. **Verify.** The admin sees Nour once on the roster. Another visitor sees JS-B as full. SQL-A still has four places.
4. **Withdraw.** Nour cancels before the deadline. Her history shows the withdrawal and JS-B has one open seat again.

> **Proposed scope.** One location, in-person classes, immediate confirmation and payment at the center. Keep online payments, videos, attendance, exams, certificates and waiting lists for a later release.

## 2. Who can do what?

A functional requirement describes an action the product supports. An acceptance check tells us how to demonstrate that it works.

### Permissions

| Action | Guest | Student | Admin |
| --- | --- | --- | --- |
| Browse published courses and groups | Yes | Yes | Yes |
| Reserve a seat | Sign in first | Self only | For a registered student |
| View a timetable and enrollments | No | Own only | Any student |
| Cancel an enrollment | No | Own, with 24 hours' notice | Any, before the first lesson |
| View a named class roster | No | No | Yes |
| Manage courses, groups and students | No | No | Yes |
| View enrollment charts | No | No | Yes |

A guest is a signed-out visitor. **Instructors** appear on timetables. In the first release the office manages their schedules, so they need no separate account. Public registration creates students only.

### Features and acceptance checks

| ID | Feature | What a reviewer can verify |
| --- | --- | --- |
| F01 | Landing page | Display contact details and searchable courses. Filter by level and show a clear View groups action. |
| F02 | Accounts | Register, sign in and sign out. Reject duplicate emails and prevent public requests from creating admins. |
| F03 | Group selection | Compare instructor, dates, time, fee and free seats. Keep full groups visible. Allow filtering to open groups. |
| F04 | Enrollment | Confirm once and show a reference. If the final seat goes, show the reason and offer other groups. |
| F05 | My learning | Show all upcoming classes for confirmed enrollments, the cancellation deadline and previous enrollments. |
| F06 | Courses | Create, edit and archive courses. Block archiving while a published group still has upcoming or ongoing classes. |
| F07 | Schedules | Prepare a group, assign a teacher and room, add dates and publish. Reject invalid capacity or scheduling conflicts. |
| F08 | Students | Search by name or email, update contact details and inspect history. Admin bookings use the same seat checks. |
| F09 | Dashboard | Filter by course or start date. Show group rosters, confirmed seats versus capacity and a chart comparing groups. |

## 3. Can this student enroll?

An empty seat is necessary, but it does not guarantee that the student can attend. Check every dated meeting against the student's existing timetable.

### Worked example · One Monday

| Meeting | Local time | Decision |
| --- | --- | --- |
| Existing class | 16:00-18:00 | Confirmed |
| Option A | 17:00-19:00 | Reject. The classes overlap by one hour. |
| Option B | 18:00-20:00 | Allow if all other dates also fit. |

Two meetings clash when `newStart < existingEnd` and `newEnd > existingStart`. The strict comparisons allow back-to-back lessons. A conflict on even one date rules out the entire group.

### Business rules to confirm with the center

- **Publish.** A group needs a course, one instructor, one room and at least one future lesson. Its seat limit must be positive and fit the room. Reject clashes within the group and with other published groups using that room or teacher.
- **Reserve.** Students may join a published group before its first lesson. Count confirmed seats only. A repeat request returns the existing booking. Reject timetable clashes and full groups. The office follows these rules too.
- **Withdraw.** Students may cancel at least 24 hours before the first lesson. An admin can cancel an enrollment or the whole group before that lesson. Cancelling a group closes it and cancels its active enrollments together.
- **Preserve the timetable.** Freeze the dates, room, instructor, price and limit after publication. Store meeting instants in UTC and display them in `Africa/Cairo`. The center collects payment separately.

### What students see

| Label | Rule | Action |
| --- | --- | --- |
| Open | Before first lesson, seats remain | Review all dates and request one seat. |
| Full | Before first lesson, no seats left | Offer other groups for this course. |
| Started | First lesson has begun | Close enrollment, keep the timetable. |
| Cancelled | Admin cancelled the group | Keep history, remove future classes. |

> **Boundary test.** For JS-B starting at 18:00 on 9 January, withdrawal at 18:00 on 8 January is allowed. At 18:01 the student needs help from the office.

## 4. How the data fits together

One course can have many groups. A student can join many groups and each group can have many students. The enrollments table connects them and records the fee and status of each reservation.

```mermaid
erDiagram
    users ||--o{ auth_sessions : has
    courses ||--o{ course_groups : offers
    instructors ||--o{ course_groups : teaches
    rooms ||--o{ course_groups : hosts
    course_groups ||--o{ class_meetings : contains
    users ||--o{ enrollments : makes
    course_groups ||--o{ enrollments : receives
```

### Proposed MySQL schema

Each table has an `id` primary key. An `_id` field links to the related row. For instance, `student_id` points to an account in `users` whose role is student.

| Table | Main fields besides id | Integrity rule |
| --- | --- | --- |
| users | name, email, phone, password_hash, role | Unique normalized email. Student or admin. |
| auth_sessions | user_id, token_hash, expires_at | Unique hash. Remove on logout. |
| courses | title, description, syllabus, level, archived_at | Hide archived courses from the public catalog. |
| instructors | display_name, active | Active when assigned. |
| rooms | name, capacity | Unique name, positive capacity. |
| course_groups | course_id, instructor_id, room_id, code, seat_limit, fee_minor, state | Unique code. Draft, published or cancelled. |
| class_meetings | group_id, start_utc, end_utc | End follows start. Index by group and start. |
| enrollments | student_id, group_id, status, fee_minor, confirmed_at, cancelled_at | Unique student and group pair. Confirmed or cancelled. |

### What belongs where?

1. **Count seats once.** Calculate remaining seats as the limit minus confirmed enrollments. Joining four lesson rows before counting would turn 11 students into 44 rows. Count by group first.
2. **Keep the fee.** Store integer piastres. Copy the agreed fee into the enrollment. EGP 1,200 becomes 120000 piastres. The quoted amount says nothing about whether the student has paid.
3. **Handle rejoining.** Recheck eligibility and reactivate the same cancelled row if permitted. Index (group_id, status) for roster counts. A full event history can come later.

## 5. How to protect the last seat

React displays a recent seat count. The server decides whether the next enrollment succeeds. Two students can legitimately see the same last seat at once.

```mermaid
flowchart TD
    UI["React, React Router and Tailwind CSS"] -->|"HTTPS / JSON"| API["Node.js and Express"]
    API --> AUTH["Session and permission checks"]
    AUTH --> BOOK["Enrollment and timetable rules"]
    AUTH --> ADMIN["Catalog and reporting rules"]
    BOOK --> DB["MySQL with InnoDB"]
    ADMIN --> DB
```

### REST API outline

All routes start with `/api`. Use one Express application with separate modules for accounts, catalog, scheduling and enrollment. Both the admin panel and the student pages call the same enrollment logic.

| Access | Request | Responsibility |
| --- | --- | --- |
| Public | GET /courses, GET /courses/:id/groups | Search courses and return published groups, dates, fees and seats. Hide student details. |
| Account | POST /auth/register, /auth/login, /auth/logout | Create a student, start a session or sign out. |
| Student | POST /enrollments, GET /me/enrollments | Reserve by group ID or view personal history and classes. Get identity from the session. |
| Student or admin | POST /enrollments/:id/cancel | Check ownership, status and time limits. |
| Admin | /admin/courses, /admin/groups, /admin/students | Read, create and update permitted fields. Publish or cancel groups through explicit actions. |
| Admin | /admin/enrollments, /admin/reports | Add a registered student, view a roster or read group statistics. |

### Two requests arrive for JS-B

1. **Take turns.** In a MySQL InnoDB transaction at READ COMMITTED, lock the group row and then the student row with FOR UPDATE. Keep one database connection until commit or rollback.
2. **Check again.** Read the latest state, start time, confirmed count and student's timetable. Use the group's stored fee. The student lock also serializes simultaneous requests for conflicting groups.
3. **Commit once.** Return 200 for an existing confirmed seat before testing capacity. Otherwise report a conflict with 409 and roll back, or commit a new enrollment (201) or reactivation (200).
4. **Keep writers consistent.** Apply the same locks to office bookings and withdrawals. A group cancellation locks the group first. Publishing locks the assigned room and teacher before rechecking their calendars.

> **Why this works.** The first transaction changes JS-B from 11 to 12 confirmed students. The next request waits, sees 12 and offers another group. Disabling a button alone cannot coordinate two browsers.

## 6. What counts as reliable?

Non-functional requirements define how well the product should work. These are proposed tests for the release, with fictional records and a controlled clock.

### Quality checks

| Area | Target and verification |
| --- | --- |
| Access control | Check roles and ownership in Express on every protected request. A student cannot see a roster or change another student's enrollment, even with a valid enrollment ID. |
| Account safety | Hash passwords with Argon2id. Use server sessions with Secure, HttpOnly and SameSite cookies over HTTPS. Test expiry, logout, login rate limits and CSRF protection on writes. |
| Privacy | Validate input and use parameterized queries. Keep secrets outside Git. Check public data and logs for leaked contact details, passwords and session tokens. |
| Reliability | Send 20 eligible students to claim one remaining seat. Expect one new enrollment and 19 conflicts. Simultaneously request two overlapping groups for one student. At most one may succeed. |
| Performance | With 10,000 enrollments and 10 concurrent readers in staging, aim for 95% of 200 group listing requests to finish within 500 ms. Record errors separately. |
| Usability | Enroll by keyboard at 360 px and 1280 px without horizontal scrolling. Mark a full group in text. Test loading, empty, retry and schedule conflict states. |
| Recovery | Rebuild the demo from versioned migrations and sample records. Before storing real student data, test restoring a backup to a separate database. |

### Debugging a wrong seat count

1. **React.** If JS-B shows zero places after a withdrawal, inspect the group listing in the browser Network panel. Does the response still say zero? Verify the page fetches fresh data after a cancellation.
2. **Express.** Check the group ID and the rule for counting only confirmed students. Look for stale data or a response sent before the transaction commits.
3. **MySQL.** Count confirmed enrollments for that group before joining lessons. Test a group with four meetings and 11 students. The expected result is one open seat out of 12.

### Engineering references

- **MySQL InnoDB** · [Locking reads](https://dev.mysql.com/doc/refman/8.4/en/innodb-locking-reads.html) and [transaction isolation levels](https://dev.mysql.com/doc/refman/8.4/en/innodb-transaction-isolation-levels.html)
- **OWASP** · [Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- **OWASP** · [Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [parameterized queries](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html) and [logging](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)

## 7. The first development task

Start with the choice students need to make. A visitor should be able to find JavaScript Basics once in the catalog, then compare its two groups side by side.

### Ticket SH-01 · Find a course and compare groups

**User story.** As a student with a busy timetable, I want to compare fees, times and remaining seats before signing in so I can choose a group I can attend.

- [ ] Sketch two mobile screens. The landing page offers search, level filters and course cards. A course page shows the syllabus and a list of groups.
- [ ] Use the page 1 data. Render two course cards. JavaScript Basics opens two group options, while SQL Essentials opens one. Explain why each list needs its own stable ID.
- [ ] Build reusable React components for a course card and a group row. Display the time, teacher, fee and free seats. Show Full on JS-A and one remaining seat on JS-B.
- [ ] Keep the course and group IDs in the URL so refresh preserves the choice. Handle an unknown course, an empty catalog and a course without published groups.
- [ ] Replace sample data with the Express catalog routes backed by MySQL. Test loading, failure and retry. Verify that public responses contain no student names.

### Build order after SH-01

| Ticket | Deliverable | Proof in a demonstration |
| --- | --- | --- |
| SH-02 | Accounts and roles | Sign in and out. Deny a direct student request for the admin roster. |
| SH-03 | Scheduling | Publish a group. Reject a room that is too small or a teacher with a time conflict. |
| SH-04 | Enrollment | Reserve a seat, refresh the timetable, withdraw and rejoin. Test the last seat with two students. |
| SH-05 | Admin dashboard | Find a student, manage courses and compare seat totals against actual rosters. |
| SH-06 | Delivery | Run tests, deploy the demo, document setup and record both student and coordinator journeys. |

### Your first design review

Mariam has a confirmed place in SQL-A. A student has just withdrawn from JS-A, so both JavaScript groups now have one seat available. The groups meet on the dates shown on page 1.

> **Decide before coding.** Which JavaScript group can Mariam join? Name the exact weekday and time interval that rules out the other group. Write one Given / When / Then test for that rejection.
