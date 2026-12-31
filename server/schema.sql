-- Money is stored as piastres. Times are UTC epoch milliseconds.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  phone VARCHAR(32) NOT NULL DEFAULT '',
  password_hash VARCHAR(200) NOT NULL,
  role VARCHAR(12) NOT NULL CHECK(role IN ('student','admin')),
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(90) NOT NULL,
  description VARCHAR(420) NOT NULL,
  syllabus TEXT NOT NULL,
  level VARCHAR(20) NOT NULL,
  art VARCHAR(20) NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS instructors (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(60) NOT NULL UNIQUE,
  capacity INTEGER NOT NULL CHECK(capacity>0)
);
CREATE TABLE IF NOT EXISTS course_groups (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  course_id INTEGER NOT NULL,
  instructor_id INTEGER NOT NULL,
  room_id INTEGER NOT NULL,
  code VARCHAR(24) NOT NULL UNIQUE,
  seat_limit INTEGER NOT NULL CHECK(seat_limit>0),
  fee_minor INTEGER NOT NULL CHECK(fee_minor>=0),
  state VARCHAR(15) NOT NULL CHECK(state IN ('draft','published','cancelled')),
  FOREIGN KEY (course_id) REFERENCES courses(id),
  FOREIGN KEY (instructor_id) REFERENCES instructors(id),
  FOREIGN KEY (room_id) REFERENCES rooms(id)
);
CREATE TABLE IF NOT EXISTS class_meetings (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  group_id INTEGER NOT NULL,
  start_utc BIGINT NOT NULL,
  end_utc BIGINT NOT NULL,
  CHECK(end_utc>start_utc),
  FOREIGN KEY (group_id) REFERENCES course_groups(id) ON DELETE CASCADE,
  UNIQUE(group_id,start_utc)
);
CREATE TABLE IF NOT EXISTS enrollments (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  student_id INTEGER NOT NULL,
  group_id INTEGER NOT NULL,
  status VARCHAR(15) NOT NULL CHECK(status IN ('confirmed','cancelled')),
  fee_minor INTEGER NOT NULL,
  confirmed_at BIGINT NOT NULL,
  cancelled_at BIGINT,
  FOREIGN KEY (student_id) REFERENCES users(id),
  FOREIGN KEY (group_id) REFERENCES course_groups(id),
  UNIQUE(student_id,group_id)
);
CREATE TABLE IF NOT EXISTS mutation_guard (id INTEGER PRIMARY KEY);
CREATE TABLE IF NOT EXISTS schema_versions (id INTEGER PRIMARY KEY);
