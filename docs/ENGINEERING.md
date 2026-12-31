# Engineering notes

## What changed after planning

The product has one client, one Express service and one relational store. The local demo and MySQL installations share the same application rules. The design brief is retained in this folder as a historical planning document. The implemented contract below takes precedence.

- The catalog response includes both courses and groups to reduce round trips. The student view and the admin workspace each have an additional API request.
- The eight domain tables are joined by two small infrastructure tables. The first holds a write lock. The other identifies sample data so a seeded deployment cannot accidentally run in production.
- Meetings use UTC milliseconds. The office enters Cairo wall times. Ambiguous or missing times around a clock change are rejected. Syllabi are short lists stored as delimited text.
- The test center moves its sample timetable forward when initializing a new database. The example dates in the plan illustrate a fixed test case.
- The UI renders occupancy charts using native progress elements. Readable numbers appear beside every bar.

## Trace one reservation

1. The student opens a course. Its URL includes the course ID and the selected group ID. Reloading reconstructs the selection.
2. The confirmation dialog shows all lessons and the single fee. The client submits the group ID. The server reads the student's identity from the session.
3. A transaction checks publication state, the current booking, the first lesson and the number of confirmed reservations. Retries return the existing seat. A cancelled seat can be reactivated only after checking capacity and the student's timetable again.
4. Two lessons conflict when the start of each falls before the end of the other. The database joins the chosen group's actual meetings with the student's confirmed meetings. Two back-to-back classes are allowed.
5. Saving one enrollment reserves every meeting. On failure the transaction rolls back. The client fetches fresh counts and enrollment data.

For a small single-center system the MySQL writer takes a row lock on one persistent guard record before checking capacity. SQLite uses an immediate transaction with an in-process queue. Serializing writes trades throughput for a simple rule that also covers cross-group student conflicts, instructor assignments and room bookings. Reads can run concurrently on MySQL. A larger deployment could lock only the affected groups and students in a consistent order and test simultaneous schedule changes.

## Data relationships

```mermaid
erDiagram
  users ||--o{ auth_sessions : owns
  users ||--o{ enrollments : reserves
  courses ||--o{ course_groups : offers
  rooms ||--o{ course_groups : hosts
  instructors ||--o{ course_groups : teaches
  course_groups ||--o{ class_meetings : schedules
  course_groups ||--o{ enrollments : accepts
```

A course is reusable content. A group fixes the time, seats, teacher, room and fee. A meeting stores an individual date. The enrollment table joins a student to a group. Its unique student and group pair prevents duplicate seats. Reactivating a cancelled record retains that ID but replaces its previous confirmation and withdrawal timestamps. The system does not keep a full event audit trail.

## API reference

All routes begin with `/api`. Mutations require JSON and the `X-Orbit: web` header from the same origin. Session tokens are opaque, stored as hashes, and expire after seven days. Passwords are salted with a random nonce and processed using Argon2id.

| Method and path | Permission | Result |
| --- | --- | --- |
| GET /session | Public | Current identity, demo availability and server time |
| POST /auth/register | Public | Creates a student, even if a role is supplied |
| POST /auth/login and /auth/logout | Public | Starts or invalidates a cookie session |
| GET /courses | Public | Visible courses and published groups with free seats |
| GET /courses/:id/groups | Public | Published group schedules for one course |
| GET /me/enrollments | Student | Own enrollment history and timetable |
| POST /enrollments | Student | Uses group_id and session identity |
| POST /enrollments/:id/cancel | Owner or admin | Student withdrawal until 24 hours before class, or office cancellation before the first lesson |
| GET /admin/overview | Admin | Roster data, course and resource inventory and report inputs |
| POST /admin/courses | Admin | Creates course content |
| PATCH /admin/courses/:id | Admin | Updates content |
| POST /admin/courses/:id/archive | Admin | Archives or restores using the archived flag |
| POST /admin/groups | Admin | Creates a draft or published group |
| PATCH /admin/groups/:id | Admin | Edits or publishes a draft |
| POST /admin/groups/:id/cancel | Admin | Cancels the group and its active enrollments together |
| POST /admin/instructors and /admin/rooms | Admin | Adds scheduling resources |
| PATCH /admin/students/:id | Admin | Changes a student's name and phone |
| POST /admin/enrollments | Admin | Enrolls a registered student using student_id and group_id |

A newly reserved seat returns 201. An existing or reactivated enrollment returns 200. Invalid requests return 400, a missing session 401, insufficient access 403 and missing resources 404. Schedule conflicts and full groups return 409. Excessive unsuccessful login attempts return 429.

## Debugging and release checks

- Start with the smallest failing request in the browser Network panel. Check its group ID, response code and error message. Avoid logging raw cookies, addresses, phone numbers or passwords.
- Compare the number of confirmed enrollments in a group against seat_limit. Count before joining meetings, otherwise four lessons multiply every student's row.
- Use the integration tests to reproduce conflicting schedules and simultaneous requests. Test a clean MySQL installation with the actual deployment credentials and transport before accepting live registrations.
- The bundled test suite targets functionality. The performance target in the planning document and a backup restore still require checks on the target host.
- Replace the fictional About page and configure a real office contact before giving the project to a client. For a larger center add pagination, audit events, a rate-limit store shared by instances, and tested password recovery.
