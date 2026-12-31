# ServiceHub Academy

**Orbit Academy** is the sample client for this full-stack course booking project. A student chooses a group, reserves one seat and gets every class in their timetable. An administrator maintains the catalog, assigns teachers and rooms, and manages rosters.

[دليل التشغيل والشرح بالعربي](docs/START-AR.md) · [Architecture and API](docs/ENGINEERING.md) · [Original requirements](docs/ServiceHub-Academy.md)

## Run the working demo

Use Node.js **24.8 or newer**. The tested runtime was 24.18.0. Extract the complete ZIP into a writable folder first. On Windows double-click **Start-ServiceHub.cmd**. Keep the console open while using the app. Stop it with Ctrl+C.

For any operating system, run the following in the folder with package.json.

```sh
npm start
```

Visit [http://127.0.0.1:4173](http://127.0.0.1:4173). The ZIP includes the JavaScript server dependencies, artwork and ready-to-serve frontend. A fresh Git checkout needs `npm ci` first. Opening the HTML file directly will skip the API server.

Under **Sign in**, use a demo shortcut or create a student account.

| Demo | Email | Password |
| --- | --- | --- |
| Student | student@orbit.example | OrbitDemo!2027 |
| Admin | admin@orbit.example | OrbitDemo!2027 |

These accounts exist only in a seeded installation. Keep the demo on localhost and use fictional data. SQLite saves changes in `data/academy.sqlite`. Choose a fresh DB_FILE path to start another sample without deleting previous work. Bookmarks are stored per browser.

## A two-minute walkthrough

1. Explore six courses and filter to beginner groups. JavaScript Basics has one full morning group and an evening group with one seat.
2. Sign in with the student demo. Mariam already studies SQL. Try JS-B to see a real schedule conflict. Reserve PY-A and check the four additional lessons in My learning.
3. Sign out and register a new student. Book the last JS-B seat. Refresh to verify persistence.
4. Sign out, select Admin demo, open Groups and inspect the JS-B roster. The dashboard counts one seat per student. Withdraw the test enrollment and watch the count change.
5. In Rooms & teachers add a resource, then create a group under Groups. Save a draft before publishing. Try assigning a teacher who already has a class at that time.

The first startup schedules courses relative to the current date so the demo can be repeated in a new database. Times are shown in Cairo. Fees are for the full course, collected at the office. There is no payment gateway.

## Work on the code

| Path | Purpose |
| --- | --- |
| client/ | Editable React components, shared UI, navigation and build configuration |
| public/ | Static entry point, hand-drawn illustrations, CSS, icons and browser build |
| server/app.js | Express routes, session checks, access control, validation and error responses |
| server/academy.js | Timetables, group publishing, enrollment and withdrawals |
| server/db.js and schema.sql | Transactions, tables and indexes for SQLite and MySQL |
| server/seed.js | Demo accounts and sample data |
| test/academy.test.js | Integration tests with real HTTP requests over local sockets and booking service tests |

Run `npm test` from the project root. Tests use an isolated in-memory SQLite database by default. To exercise mysql2 in your own environment set TEST_DATABASE_URL to a **new empty** MySQL database named orbit_test_ followed by a unique suffix. Tests populate it and leave it available for inspection. Use a new test database for the next run.

Change the JSX in client, then rebuild. The following commands require npm registry access.

```sh
npm --prefix client install
npm run build
npm start
```

The development build uses React 18, Tailwind 3 utilities and the TypeScript compiler to transform JavaScript with JSX. The packaged offline build was tested with React 16.8.6 and a small local utility stylesheet because these were available offline. The custom styles and course artwork are shared. The online build replaces the packaged runtime and utility CSS. Run the browser walkthrough again after rebuilding. Client routing uses the browser History API. No remote script or font is required at runtime.

## MySQL and deployment

1. Provision a separate UTF-8 MySQL 8 database and a dedicated application user with schema creation, index and data access on that database only. The server creates its tables on startup. Use `CREATE DATABASE orbit_academy CHARACTER SET utf8mb4;` with an authorized database administrator.
2. Copy .env.example to .env. Set DATABASE_URL to your MySQL connection string. URL-encode special characters in credentials. Set DEMO=0 for an empty center. Use DEMO=1 only with an empty local demonstration database and a loopback host.
3. For a clean database supply ADMIN_EMAIL and ADMIN_PASSWORD through the process environment and run `npm run admin` once. Use at least 14 characters. Remove the bootstrap variables afterwards. Create instructors and rooms before publishing the first group.
4. The Dockerfile builds the frontend and starts Express on port 4173. Build with `docker build -t servicehub-academy .`. Supply DATABASE_URL at runtime. Use HTTPS at the reverse proxy with the app and API on the same origin. Production requires MySQL, sends Secure cookies and refuses a database containing demo records.
5. Before taking live student data, replace the example contact information, test the target environment, review data retention and account recovery with the center, configure monitoring and rate limits, and verify a backup restore. Use private networking or a TLS-enabled database connection. Keep credentials out of Git.

The package is a working local portfolio release. No hosting account, DNS, live email service or external payment processor is configured. Enrollment is immediate. Online payments, certificates, video delivery, attendance and automated messaging are outside this release.

## Distribution

Use the included .gitignore when publishing your own repository. It excludes local data, credentials and installed packages. Include the license notices beside React and Lucide assets. Do not commit a populated database.
