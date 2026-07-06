const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const mysql = require('mysql2/promise');
const { Sequelize, DataTypes, Op } = require('sequelize');

const app = express();
const PORT = process.env.PORT || 2000;
const DB_NAME = 'jals_academy';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || 'alen';
const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_PORT = Number(process.env.DB_PORT || 3306);
const JWT_SECRET = process.env.JWT_SECRET || 'jals-academy-secret-key';
const EMAIL_USER = process.env.EMAIL_USER || 'bitwisitech@gmail.com';
const EMAIL_PASS = process.env.EMAIL_PASS || 'pvtc azas iuwc qslp';

const PUBLIC_DIR = path.join(__dirname, 'public');

app.use(cors());
app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(PUBLIC_DIR));

const sequelize = new Sequelize(DB_NAME, DB_USER, DB_PASSWORD, {
  host: DB_HOST,
  port: DB_PORT,
  dialect: 'mysql',
  logging: false,
  timezone: '+07:00',
  define: {
    underscored: true,
    timestamps: true
  }
});

const ProgramStudy = sequelize.define(
  'ProgramStudy',
  {
    code: { type: DataTypes.STRING(30), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(140), allowNull: false, unique: true },
    faculty: { type: DataTypes.STRING(140), allowNull: true },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' }
  },
  { tableName: 'akademic_program_studies' }
);

const User = sequelize.define(
  'User',
  {
    username: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    password: { type: DataTypes.STRING(255), allowNull: false },
    fullName: { type: DataTypes.STRING(120), allowNull: false, field: 'full_name' },
    role: {
      type: DataTypes.ENUM('admin', 'dosen', 'mahasiswa'),
      allowNull: false,
      defaultValue: 'mahasiswa'
    },
    email: { type: DataTypes.STRING(120), allowNull: true },
    phone: { type: DataTypes.STRING(40), allowNull: true },
    nim: { type: DataTypes.STRING(30), allowNull: true },
    nidn: { type: DataTypes.STRING(30), allowNull: true },
    programStudyId: { type: DataTypes.INTEGER, allowNull: true, field: 'program_study_id' },
    programStudi: { type: DataTypes.STRING(120), allowNull: true, field: 'program_studi' }
  },
  { tableName: 'akademic_users' }
);

const AcademicClass = sequelize.define(
  'AcademicClass',
  {
    name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    academicYear: { type: DataTypes.STRING(20), allowNull: false, field: 'academic_year' },
    semester: { type: DataTypes.ENUM('Ganjil', 'Genap'), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true }
  },
  { tableName: 'akademic_classes' }
);

const Course = sequelize.define(
  'Course',
  {
    code: { type: DataTypes.STRING(30), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(140), allowNull: false },
    credits: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 3 },
    semester: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    description: { type: DataTypes.TEXT, allowNull: true }
  },
  { tableName: 'akademic_courses' }
);

const KrsSubmission = sequelize.define(
  'KrsSubmission',
  {
    status: {
      type: DataTypes.ENUM('pending', 'validated', 'rejected'),
      allowNull: false,
      defaultValue: 'pending'
    },
    pdfPath: { type: DataTypes.STRING(500), allowNull: true, field: 'pdf_path' },
    note: { type: DataTypes.TEXT, allowNull: true },
    semester: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    academicYear: { type: DataTypes.STRING(20), allowNull: false, field: 'academic_year' }
  },
  { tableName: 'akademic_krs_submissions' }
);

const Grade = sequelize.define(
  'Grade',
  {
    attendanceScore: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'attendance_score' },
    assignmentScore: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'assignment_score' },
    midtermScore: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'midterm_score' },
    finalScore: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'final_score' },
    totalScore: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0, field: 'total_score' },
    gradeLetter: { type: DataTypes.STRING(5), allowNull: false, defaultValue: 'E', field: 'grade_letter' },
    notes: { type: DataTypes.TEXT, allowNull: true }
  },
  { tableName: 'akademic_grades' }
);

const CourseActivity = sequelize.define(
  'CourseActivity',
  {
    type: {
      type: DataTypes.ENUM('materi', 'video', 'absensi', 'tugas', 'uts', 'uas'),
      allowNull: false,
      defaultValue: 'materi'
    },
    title: { type: DataTypes.STRING(180), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    resourceUrl: { type: DataTypes.STRING(700), allowNull: true, field: 'resource_url' },
    youtubeUrl: { type: DataTypes.STRING(700), allowNull: true, field: 'youtube_url' },
    dueAt: { type: DataTypes.DATE, allowNull: true, field: 'due_at' },
    isPublished: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_published' }
  },
  {
    tableName: 'akademic_course_activities',
    indexes: [{ fields: ['course_id', 'type'] }]
  }
);

const ActivityResponse = sequelize.define(
  'ActivityResponse',
  {
    responseText: { type: DataTypes.TEXT, allowNull: true, field: 'response_text' },
    fileUrl: { type: DataTypes.STRING(700), allowNull: true, field: 'file_url' },
    photoUrl: { type: DataTypes.STRING(700), allowNull: true, field: 'photo_url' },
    locationLabel: { type: DataTypes.STRING(255), allowNull: true, field: 'location_label' },
    latitude: { type: DataTypes.DECIMAL(10, 7), allowNull: true },
    longitude: { type: DataTypes.DECIMAL(10, 7), allowNull: true },
    status: {
      type: DataTypes.ENUM('submitted', 'present', 'late', 'reviewed'),
      allowNull: false,
      defaultValue: 'submitted'
    },
    score: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
    feedback: { type: DataTypes.TEXT, allowNull: true }
  },
  {
    tableName: 'akademic_activity_responses',
    indexes: [{ unique: true, fields: ['activity_id', 'student_id'] }]
  }
);

const Announcement = sequelize.define(
  'Announcement',
  {
    title: { type: DataTypes.STRING(160), allowNull: false },
    content: { type: DataTypes.TEXT, allowNull: false },
    attachmentUrl: { type: DataTypes.STRING(700), allowNull: true, field: 'attachment_url' },
    attachmentName: { type: DataTypes.STRING(255), allowNull: true, field: 'attachment_name' },
    audience: {
      type: DataTypes.ENUM('semua', 'admin', 'dosen', 'mahasiswa'),
      allowNull: false,
      defaultValue: 'semua'
    }
  },
  { tableName: 'akademic_announcements' }
);

const PasswordResetCode = sequelize.define(
  'PasswordResetCode',
  {
    email: { type: DataTypes.STRING(120), allowNull: false },
    code: { type: DataTypes.STRING(6), allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false, field: 'expires_at' },
    usedAt: { type: DataTypes.DATE, allowNull: true, field: 'used_at' }
  },
  {
    tableName: 'akademic_password_reset_codes',
    indexes: [{ fields: ['email', 'code'] }]
  }
);

ProgramStudy.hasMany(User, { foreignKey: { name: 'programStudyId', allowNull: true } });
User.belongsTo(ProgramStudy, { foreignKey: { name: 'programStudyId', allowNull: true } });

User.hasMany(Course, { as: 'LecturerCourses', foreignKey: { name: 'lecturerId', allowNull: true } });
Course.belongsTo(User, { as: 'Lecturer', foreignKey: { name: 'lecturerId', allowNull: true } });

User.hasMany(AcademicClass, { as: 'ClassAdvisorClasses', foreignKey: { name: 'advisorId', allowNull: true } });
AcademicClass.belongsTo(User, { as: 'Advisor', foreignKey: { name: 'advisorId', allowNull: true } });

User.hasMany(KrsSubmission, { as: 'StudentSubmissions', foreignKey: { name: 'studentId', allowNull: false } });
KrsSubmission.belongsTo(User, { as: 'Student', foreignKey: { name: 'studentId', allowNull: false } });
AcademicClass.hasMany(KrsSubmission, { foreignKey: { name: 'classId', allowNull: false } });
KrsSubmission.belongsTo(AcademicClass, { as: 'ClassGroup', foreignKey: { name: 'classId', allowNull: false } });
Course.hasMany(KrsSubmission, { foreignKey: { name: 'courseId', allowNull: false } });
KrsSubmission.belongsTo(Course, { as: 'Course', foreignKey: { name: 'courseId', allowNull: false } });
User.hasMany(KrsSubmission, { as: 'ValidatedSubmissions', foreignKey: { name: 'validatedById', allowNull: true } });
KrsSubmission.belongsTo(User, { as: 'Validator', foreignKey: { name: 'validatedById', allowNull: true } });

KrsSubmission.hasOne(Grade, { foreignKey: { name: 'krsSubmissionId', allowNull: false } });
Grade.belongsTo(KrsSubmission, { as: 'KrsSubmission', foreignKey: { name: 'krsSubmissionId', allowNull: false } });
User.hasMany(Grade, { as: 'GivenGrades', foreignKey: { name: 'gradedById', allowNull: true } });
Grade.belongsTo(User, { as: 'Grader', foreignKey: { name: 'gradedById', allowNull: true } });

Course.hasMany(CourseActivity, { as: 'Activities', foreignKey: { name: 'courseId', allowNull: false }, onDelete: 'CASCADE' });
CourseActivity.belongsTo(Course, { as: 'Course', foreignKey: { name: 'courseId', allowNull: false } });
User.hasMany(CourseActivity, { as: 'CreatedActivities', foreignKey: { name: 'createdById', allowNull: true } });
CourseActivity.belongsTo(User, { as: 'Creator', foreignKey: { name: 'createdById', allowNull: true } });
CourseActivity.hasMany(ActivityResponse, { as: 'Responses', foreignKey: { name: 'activityId', allowNull: false }, onDelete: 'CASCADE' });
ActivityResponse.belongsTo(CourseActivity, { as: 'Activity', foreignKey: { name: 'activityId', allowNull: false } });
User.hasMany(ActivityResponse, { as: 'ActivityResponses', foreignKey: { name: 'studentId', allowNull: false } });
ActivityResponse.belongsTo(User, { as: 'Student', foreignKey: { name: 'studentId', allowNull: false } });
User.hasMany(ActivityResponse, { as: 'ReviewedActivityResponses', foreignKey: { name: 'reviewedById', allowNull: true } });
ActivityResponse.belongsTo(User, { as: 'Reviewer', foreignKey: { name: 'reviewedById', allowNull: true } });

User.hasMany(Announcement, { as: 'Announcements', foreignKey: { name: 'createdById', allowNull: true } });
Announcement.belongsTo(User, { as: 'Creator', foreignKey: { name: 'createdById', allowNull: true } });

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

let mailTransporter = null;

function getMailTransporter() {
  if (mailTransporter) return mailTransporter;
  mailTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASS
    }
  });
  return mailTransporter;
}

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(toNumber(value));
}

function gradeLetter(totalScore) {
  const score = toNumber(totalScore);
  if (score >= 85) return 'A';
  if (score >= 80) return 'AB';
  if (score >= 70) return 'B';
  if (score >= 65) return 'BC';
  if (score >= 60) return 'C';
  if (score >= 50) return 'D';
  return 'E';
}

function gradePoint(letter) {
  const map = { A: 4, AB: 3.5, B: 3, BC: 2.5, C: 2, D: 1, E: 0 };
  return map[String(letter).toUpperCase()] ?? 0;
}

function cleanCredentialText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
}

function usernameBaseFromName(fullName) {
  const parts = cleanCredentialText(fullName).split(/\s+/).filter(Boolean);
  return parts.slice(0, 3).join('.') || 'pengguna';
}

function passwordFromName(fullName) {
  const firstName = cleanCredentialText(fullName).split(/\s+/).filter(Boolean)[0] || 'jals';
  return `${firstName}123`;
}

async function uniqueUsernameFromName(fullName) {
  const base = usernameBaseFromName(fullName).slice(0, 42);
  let username = base;
  let counter = 2;

  while (await User.findOne({ where: { username } })) {
    username = `${base}${counter}`;
    counter += 1;
  }

  return username;
}

function currentYearSemester() {
  const now = new Date();
  return {
    year: `${now.getFullYear()}/${now.getFullYear() + 1}`,
    semester: now.getMonth() + 1 >= 8 ? 'Ganjil' : 'Genap'
  };
}

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      role: user.role,
      fullName: user.fullName
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Token tidak ditemukan.' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.auth = payload;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token tidak valid atau sudah kedaluwarsa.' });
  }
}

async function currentUser(req) {
  return User.findByPk(req.auth.id, {
    attributes: ['id', 'username', 'fullName', 'role', 'email', 'phone', 'nim', 'nidn', 'programStudyId', 'programStudi'],
    include: [{ model: ProgramStudy }]
  });
}

function roleGuard(...roles) {
  return asyncHandler(async (req, res, next) => {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ message: 'Akun tidak ditemukan.' });
    if (!roles.includes(user.role)) {
      return res.status(403).json({ message: 'Anda tidak memiliki akses ke fitur ini.' });
    }
    req.user = user;
    next();
  });
}

async function ensureDatabase() {
  const connection = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD
  });

  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await connection.end();
}

async function ensureAnnouncementAttachmentColumns() {
  const queryInterface = sequelize.getQueryInterface();
  const table = await queryInterface.describeTable('akademic_announcements');

  if (!table.attachment_url) {
    await queryInterface.addColumn('akademic_announcements', 'attachment_url', {
      type: DataTypes.STRING(700),
      allowNull: true
    });
  }

  if (!table.attachment_name) {
    await queryInterface.addColumn('akademic_announcements', 'attachment_name', {
      type: DataTypes.STRING(255),
      allowNull: true
    });
  }
}

async function ensureActivityResponseColumns() {
  const queryInterface = sequelize.getQueryInterface();
  const table = await queryInterface.describeTable('akademic_activity_responses');

  if (!table.photo_url) {
    await queryInterface.addColumn('akademic_activity_responses', 'photo_url', {
      type: DataTypes.STRING(700),
      allowNull: true
    });
  }

  if (!table.location_label) {
    await queryInterface.addColumn('akademic_activity_responses', 'location_label', {
      type: DataTypes.STRING(255),
      allowNull: true
    });
  }

  if (!table.latitude) {
    await queryInterface.addColumn('akademic_activity_responses', 'latitude', {
      type: DataTypes.DECIMAL(10, 7),
      allowNull: true
    });
  }

  if (!table.longitude) {
    await queryInterface.addColumn('akademic_activity_responses', 'longitude', {
      type: DataTypes.DECIMAL(10, 7),
      allowNull: true
    });
  }
}

async function seedDefaults() {
  const defaultProgramStudies = [
    { code: 'PJKR', name: 'Pendidikan Jasmani, Kesehatan dan Rekreasi', faculty: 'Fakultas Keguruan dan Ilmu Pendidikan' },
    { code: 'TI', name: 'Teknik Informatika', faculty: 'Fakultas Teknik' },
    { code: 'PGSD', name: 'Pendidikan Guru Sekolah Dasar', faculty: 'Fakultas Keguruan dan Ilmu Pendidikan' }
  ];

  for (const item of defaultProgramStudies) {
    await ProgramStudy.findOrCreate({
      where: { code: item.code },
      defaults: item
    });
  }

  const pjkr = await ProgramStudy.findOne({ where: { code: 'PJKR' } });

  const defaults = [
    {
      username: 'admin',
      password: 'admin123',
      fullName: 'Administrator J4LS',
      role: 'admin',
      email: 'admin@jals.ac.id'
    },
    {
      username: 'dosen',
      password: 'dosen123',
      fullName: 'Dosen J4LS',
      role: 'dosen',
      email: 'dosen@jals.ac.id',
      phone: '081234567890',
      nidn: '19881212001',
      programStudyId: pjkr?.id,
      programStudi: pjkr?.name || 'Pendidikan Jasmani, Kesehatan dan Rekreasi'
    },
    {
      username: 'mahasiswa',
      password: 'mahasiswa123',
      fullName: 'Mahasiswa J4LS',
      role: 'mahasiswa',
      email: 'mhs@jals.ac.id',
      phone: '081234567891',
      nim: 'J4LS2026001',
      programStudyId: pjkr?.id,
      programStudi: pjkr?.name || 'Pendidikan Jasmani, Kesehatan dan Rekreasi'
    }
  ];

  for (const item of defaults) {
    const hashed = await bcrypt.hash(item.password, 10);
    const [user] = await User.findOrCreate({
      where: { username: item.username },
      defaults: {
        username: item.username,
        password: hashed,
        fullName: item.fullName,
        role: item.role,
        email: item.email,
        phone: item.phone || null,
        nim: item.nim || null,
        nidn: item.nidn || null,
        programStudyId: item.programStudyId || null,
        programStudi: item.programStudi || null
      }
    });

    if (user.password !== hashed) {
      await user.update({
        password: user.password,
        fullName: item.fullName,
        role: item.role,
        email: item.email,
        phone: item.phone || null,
        nim: item.nim || null,
        nidn: item.nidn || null,
        programStudyId: item.programStudyId || null,
        programStudi: item.programStudi || null
      });
    }
  }

  const dosen = await User.findOne({ where: { username: 'dosen' } });
  const mahasiswa = await User.findOne({ where: { username: 'mahasiswa' } });

  const courses = [
    { code: 'IF101', name: 'Algoritma dan Pemrograman', credits: 3, semester: 1, lecturerId: dosen?.id, description: 'Dasar logika pemrograman dan penyelesaian masalah.' },
    { code: 'IF102', name: 'Basis Data', credits: 3, semester: 2, lecturerId: dosen?.id, description: 'Perancangan dan implementasi basis data relasional.' },
    { code: 'IF103', name: 'Sistem Operasi', credits: 2, semester: 3, lecturerId: dosen?.id, description: 'Konsep proses, memori, dan manajemen sistem.' },
    { code: 'IF104', name: 'Pemrograman Web', credits: 3, semester: 3, lecturerId: dosen?.id, description: 'Pengembangan aplikasi web modern.' }
  ];

  for (const item of courses) {
    await Course.findOrCreate({ where: { code: item.code }, defaults: item });
  }

  const introCourse = await Course.findOne({ where: { code: 'IF101' } });
  if (introCourse && dosen) {
    const activities = [
      {
        type: 'materi',
        title: 'Materi Pengantar Algoritma',
        description: 'Baca materi pengantar sebelum pertemuan pertama.',
        resourceUrl: 'https://example.com/materi-pengantar-algoritma.pdf'
      },
      {
        type: 'video',
        title: 'Video Pembelajaran Dasar Algoritma',
        description: 'Tonton video ini untuk memahami konsep alur logika program.',
        youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
      },
      {
        type: 'absensi',
        title: 'Absensi Pertemuan 1',
        description: 'Isi absensi setelah mengikuti perkuliahan.'
      },
      {
        type: 'tugas',
        title: 'Tugas Harian 1',
        description: 'Buat rangkuman flowchart sederhana dan unggah jawaban.',
        dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    ];

    for (const activity of activities) {
      await CourseActivity.findOrCreate({
        where: { courseId: introCourse.id, title: activity.title },
        defaults: {
          ...activity,
          courseId: introCourse.id,
          createdById: dosen.id,
          isPublished: true
        }
      });
    }
  }

  const classes = [
    { name: 'TI-1A', academicYear: '2025/2026', semester: 'Ganjil', description: 'Kelas reguler Teknik Informatika 1A', advisorId: dosen?.id },
    { name: 'TI-1B', academicYear: '2025/2026', semester: 'Ganjil', description: 'Kelas reguler Teknik Informatika 1B', advisorId: dosen?.id }
  ];

  for (const item of classes) {
    await AcademicClass.findOrCreate({ where: { name: item.name }, defaults: item });
  }

  const announcements = [
    { title: 'Pengisian KRS Semester Ganjil', content: 'Mahasiswa wajib mengunggah PDF KRS sebelum batas akhir yang ditentukan.', audience: 'mahasiswa', createdById: dosen?.id },
    { title: 'Input Nilai Tengah Semester', content: 'Dosen diminta mengisi nilai sesuai jadwal input yang sudah dibuka.', audience: 'dosen', createdById: dosen?.id },
    { title: 'Monitoring Akademik', content: 'Admin dapat memantau status validasi KRS, mata kuliah, dan perkembangan kuliah.', audience: 'admin', createdById: dosen?.id }
  ];

  for (const item of announcements) {
    await Announcement.findOrCreate({ where: { title: item.title }, defaults: item });
  }

  if (mahasiswa) {
    const classGroup = await AcademicClass.findOne({ where: { name: 'TI-1A' } });
    const course = await Course.findOne({ where: { code: 'IF101' } });
    if (classGroup && course) {
      const [submission] = await KrsSubmission.findOrCreate({
        where: {
          studentId: mahasiswa.id,
          classId: classGroup.id,
          courseId: course.id
        },
        defaults: {
          studentId: mahasiswa.id,
          classId: classGroup.id,
          courseId: course.id,
          semester: 1,
          academicYear: '2025/2026',
          status: 'pending',
          note: 'Data contoh awal'
        }
      });

      await Grade.findOrCreate({
        where: { krsSubmissionId: submission.id },
        defaults: {
          krsSubmissionId: submission.id,
          attendanceScore: 90,
          assignmentScore: 88,
          midtermScore: 84,
          finalScore: 86,
          totalScore: 87,
          gradeLetter: 'A',
          notes: 'Data contoh'
        }
      });
    }
  }
}

function serializeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    email: user.email,
    phone: user.phone,
    nim: user.nim,
    nidn: user.nidn,
    programStudyId: user.programStudyId,
    programStudi: user.ProgramStudy?.name || user.programStudi,
    programStudy: user.ProgramStudy ? serializeProgramStudy(user.ProgramStudy) : null
  };
}

function serializeProgramStudy(item) {
  if (!item) return null;
  return {
    id: item.id,
    code: item.code,
    name: item.name,
    faculty: item.faculty,
    isActive: item.isActive
  };
}

function serializeCourse(item) {
  return {
    id: item.id,
    code: item.code,
    name: item.name,
    credits: item.credits,
    semester: item.semester,
    description: item.description,
    lecturerId: item.lecturerId,
    lecturer: item.Lecturer ? serializeUser(item.Lecturer) : null
  };
}

function serializeClass(item) {
  return {
    id: item.id,
    name: item.name,
    academicYear: item.academicYear,
    semester: item.semester,
    description: item.description,
    advisorId: item.advisorId,
    advisor: item.Advisor ? serializeUser(item.Advisor) : null
  };
}

function serializeSubmission(item) {
  return {
    id: item.id,
    studentId: item.studentId,
    classId: item.classId,
    courseId: item.courseId,
    semester: item.semester,
    academicYear: item.academicYear,
    status: item.status,
    pdfPath: item.pdfPath,
    note: item.note,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    student: item.Student ? serializeUser(item.Student) : null,
    classGroup: item.ClassGroup ? serializeClass(item.ClassGroup) : null,
    course: item.Course ? serializeCourse(item.Course) : null,
    validator: item.Validator ? serializeUser(item.Validator) : null,
    grade: item.Grade
      ? {
          id: item.Grade.id,
          attendanceScore: item.Grade.attendanceScore,
          assignmentScore: item.Grade.assignmentScore,
          midtermScore: item.Grade.midtermScore,
          finalScore: item.Grade.finalScore,
          totalScore: toNumber(item.Grade.totalScore),
          gradeLetter: item.Grade.gradeLetter,
          notes: item.Grade.notes
        }
      : null
  };
}

function serializeGrade(item) {
  return {
    id: item.id,
    krsSubmissionId: item.krsSubmissionId,
    attendanceScore: item.attendanceScore,
    assignmentScore: item.assignmentScore,
    midtermScore: item.midtermScore,
    finalScore: item.finalScore,
    totalScore: toNumber(item.totalScore),
    gradeLetter: item.gradeLetter,
    notes: item.notes,
    student: item.KrsSubmission?.Student ? serializeUser(item.KrsSubmission.Student) : null,
    course: item.KrsSubmission?.Course ? serializeCourse(item.KrsSubmission.Course) : null,
    classGroup: item.KrsSubmission?.ClassGroup ? serializeClass(item.KrsSubmission.ClassGroup) : null
  };
}

function serializeActivityResponse(item) {
  if (!item) return null;
  return {
    id: item.id,
    activityId: item.activityId,
    studentId: item.studentId,
    responseText: item.responseText,
    fileUrl: item.fileUrl,
    photoUrl: item.photoUrl,
    locationLabel: item.locationLabel,
    latitude: item.latitude === null || item.latitude === undefined ? null : toNumber(item.latitude),
    longitude: item.longitude === null || item.longitude === undefined ? null : toNumber(item.longitude),
    status: item.status,
    score: item.score === null || item.score === undefined ? null : toNumber(item.score),
    feedback: item.feedback,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    student: item.Student ? serializeUser(item.Student) : null,
    reviewer: item.Reviewer ? serializeUser(item.Reviewer) : null
  };
}

function serializeCourseActivity(item, user = null) {
  const responses = item.Responses ? item.Responses.map(serializeActivityResponse) : [];
  const myResponse = user?.role === 'mahasiswa'
    ? responses.find((response) => response.studentId === user.id) || null
    : null;

  return {
    id: item.id,
    courseId: item.courseId,
    type: item.type,
    title: item.title,
    description: item.description,
    resourceUrl: item.resourceUrl,
    youtubeUrl: item.youtubeUrl,
    dueAt: item.dueAt,
    isPublished: item.isPublished,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    creator: item.Creator ? serializeUser(item.Creator) : null,
    responses,
    myResponse,
    responseCount: responses.length
  };
}

function serializeAnnouncement(item) {
  return {
    id: item.id,
    title: item.title,
    content: item.content,
    attachmentUrl: item.attachmentUrl,
    attachmentName: item.attachmentName,
    audience: item.audience,
    createdAt: item.createdAt,
    creator: item.Creator ? serializeUser(item.Creator) : null
  };
}

function cleanUrl(value) {
  const url = String(value || '').trim();
  if (!url) return null;
  if (!/^https?:\/\/.+/i.test(url)) {
    const error = new Error('URL harus diawali http:// atau https://.');
    error.statusCode = 400;
    throw error;
  }
  return url;
}

function generateResetCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function sendPasswordResetEmail(email, code) {
  const transporter = getMailTransporter();
  await transporter.sendMail({
    from: `"J4LS ACADEMY" <${EMAIL_USER}>`,
    to: email,
    subject: 'Kode Reset Password J4LS ACADEMY',
    text: `Kode reset password Anda adalah ${code}. Kode ini berlaku selama 15 menit.`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #172033;">
        <h2 style="margin-bottom: 8px;">Reset Password J4LS ACADEMY</h2>
        <p style="margin: 0 0 16px;">Gunakan kode berikut untuk mengganti password Anda:</p>
        <div style="display:inline-block;padding:12px 18px;border-radius:10px;background:#14b879;color:#ffffff;font-size:28px;font-weight:700;letter-spacing:4px;">
          ${code}
        </div>
        <p style="margin: 16px 0 0;">Kode berlaku selama 15 menit.</p>
      </div>
    `
  });
}

function parseOptionalDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    const error = new Error('Tanggal batas waktu tidak valid.');
    error.statusCode = 400;
    throw error;
  }
  return date;
}

async function findCourseForAccess(courseId, user, mode = 'view') {
  const course = await Course.findByPk(courseId, {
    include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }]
  });
  if (!course) {
    const error = new Error('Mata kuliah tidak ditemukan.');
    error.statusCode = 404;
    throw error;
  }

  if (user.role === 'admin') return course;
  if (user.role === 'dosen' && course.lecturerId === user.id) return course;

  if (user.role === 'mahasiswa' && mode !== 'manage') {
    const submission = await KrsSubmission.findOne({
      where: {
        studentId: user.id,
        courseId: course.id,
        status: { [Op.ne]: 'rejected' }
      }
    });
    if (submission) return course;
  }

  const error = new Error('Anda tidak memiliki akses ke mata kuliah ini.');
  error.statusCode = 403;
  throw error;
}

async function findActivityForAccess(activityId, user, mode = 'view') {
  const activity = await CourseActivity.findByPk(activityId, {
    include: [
      { model: Course, as: 'Course', include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] }
    ]
  });
  if (!activity) {
    const error = new Error('Aktivitas mata kuliah tidak ditemukan.');
    error.statusCode = 404;
    throw error;
  }

  await findCourseForAccess(activity.courseId, user, mode);
  return activity;
}

function buildSummary(role, user, payload) {
  const totalMahasiswa = payload.users.filter((item) => item.role === 'mahasiswa').length;
  const totalDosen = payload.users.filter((item) => item.role === 'dosen').length;
  const totalCourses = payload.courses.length;
  const pendingKrs = payload.submissions.filter((item) => item.status === 'pending').length;
  const validatedKrs = payload.submissions.filter((item) => item.status === 'validated').length;
  const totalGrades = payload.grades.length;
  const announcementCount = payload.announcements.length;

  const mySubmissions = payload.submissions.filter((item) => item.studentId === user.id);
  const myGrades = payload.grades.filter((item) => item.student?.id === user.id);
  const myCourses = payload.courses.filter((item) => item.lecturerId === user.id);

  const weighted = myGrades.reduce(
    (acc, grade) => {
      const credits = toNumber(grade.course?.credits || 0);
      acc.points += gradePoint(grade.gradeLetter) * credits;
      acc.credits += credits;
      return acc;
    },
    { points: 0, credits: 0 }
  );

  return {
    role,
    totalMahasiswa,
    totalDosen,
    totalCourses,
    pendingKrs,
    validatedKrs,
    totalGrades,
    announcementCount,
    mySubmissionCount: mySubmissions.length,
    myCourseCount: myCourses.length,
    ipk: weighted.credits ? Number((weighted.points / weighted.credits).toFixed(2)) : 0,
    submissionsAwaitingValidation: mySubmissions.filter((item) => item.status === 'pending').length,
    averageScore: myGrades.length
      ? Number((myGrades.reduce((sum, item) => sum + toNumber(item.totalScore), 0) / myGrades.length).toFixed(2))
      : 0
  };
}

async function loadDashboardPayload(user) {
  const includeUser = {
    attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'],
    include: [{ model: ProgramStudy }]
  };

  const [users, programStudies, courses, classes, submissions, grades, announcements] = await Promise.all([
    User.findAll({ include: [{ model: ProgramStudy }], order: [['role', 'ASC'], ['fullName', 'ASC']] }),
    ProgramStudy.findAll({ order: [['name', 'ASC']] }),
    Course.findAll({ include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }], order: [['code', 'ASC']] }),
    AcademicClass.findAll({ include: [{ model: User, as: 'Advisor', attributes: ['id', 'username', 'fullName', 'role'] }], order: [['academicYear', 'DESC'], ['name', 'ASC']] }),
    KrsSubmission.findAll({
      include: [
        { model: User, as: 'Student', ...includeUser },
        { model: AcademicClass, as: 'ClassGroup', include: [{ model: User, as: 'Advisor', attributes: ['id', 'username', 'fullName', 'role'] }] },
        { model: Course, as: 'Course', include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] },
        { model: User, as: 'Validator', attributes: ['id', 'username', 'fullName', 'role'] },
        { model: Grade }
      ],
      order: [['createdAt', 'DESC']]
    }),
    Grade.findAll({
      include: [
        {
          model: KrsSubmission,
          as: 'KrsSubmission',
          include: [
            { model: User, as: 'Student', ...includeUser },
            { model: Course, as: 'Course', include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] },
            { model: AcademicClass, as: 'ClassGroup' }
          ]
        }
      ],
      order: [['updatedAt', 'DESC']]
    }),
    Announcement.findAll({ include: [{ model: User, as: 'Creator', attributes: ['id', 'username', 'fullName', 'role'] }], order: [['createdAt', 'DESC']] })
  ]);

  const allUsers = users.map(serializeUser);
  const allProgramStudies = programStudies.map(serializeProgramStudy);
  const allCourses = courses.map(serializeCourse);
  const allClasses = classes.map(serializeClass);
  const allSubmissions = submissions.map(serializeSubmission);
  const allGrades = grades.map(serializeGrade);
  const allAnnouncements = announcements.map(serializeAnnouncement);

  const myCourses = allCourses.filter((course) => course.lecturerId === user.id);
  const mySubmissions = allSubmissions.filter((item) => item.studentId === user.id);
  const myGrades = allGrades.filter((item) => item.student?.id === user.id);

  const summary = buildSummary(user.role, user, {
    users: allUsers,
    courses: allCourses,
    classes: allClasses,
    submissions: allSubmissions,
    grades: allGrades,
    announcements: allAnnouncements
  });

  const visibleAnnouncements = allAnnouncements.filter((item) => item.audience === 'semua' || item.audience === user.role);

  return {
    summary,
    users: user.role === 'admin' ? allUsers : [],
    programStudies: allProgramStudies,
    courses: user.role === 'admin' ? allCourses : user.role === 'dosen' ? myCourses : allCourses,
    classes: allClasses,
    submissions:
      user.role === 'admin'
        ? allSubmissions
        : user.role === 'dosen'
          ? allSubmissions.filter((item) => item.course?.lecturerId === user.id)
          : mySubmissions,
    grades:
      user.role === 'admin'
        ? allGrades
        : user.role === 'dosen'
          ? allGrades.filter((item) => item.course?.lecturerId === user.id)
          : myGrades,
    announcements: visibleAnnouncements,
    me: serializeUser(user)
  };
}

function computeReport(submissions, grades, student) {
  const transcript = submissions
    .map((submission) => {
      const grade = grades.find((item) => item.krsSubmissionId === submission.id);
      return {
        ...submission,
        grade
      };
    })
    .filter((item) => item.grade);

  const weighted = transcript.reduce(
    (acc, item) => {
      const credits = toNumber(item.course?.credits || 0);
      acc.points += gradePoint(item.grade.gradeLetter) * credits;
      acc.credits += credits;
      return acc;
    },
    { points: 0, credits: 0 }
  );

  return {
    student,
    transcript,
    totalSks: transcript.reduce((sum, item) => sum + toNumber(item.course?.credits || 0), 0),
    ipk: weighted.credits ? Number((weighted.points / weighted.credits).toFixed(2)) : 0,
    validatedCount: submissions.filter((item) => item.status === 'validated').length,
    pendingCount: submissions.filter((item) => item.status === 'pending').length,
    rejectedCount: submissions.filter((item) => item.status === 'rejected').length
  };
}

async function resolveProgramStudy(programStudyId, fallbackName = null) {
  if (!programStudyId) {
    return {
      programStudyId: null,
      programStudi: fallbackName ? String(fallbackName).trim() : null
    };
  }

  const programStudy = await ProgramStudy.findByPk(programStudyId);
  if (!programStudy) {
    const error = new Error('Program studi tidak ditemukan.');
    error.statusCode = 404;
    throw error;
  }

  return {
    programStudyId: programStudy.id,
    programStudi: programStudy.name
  };
}

async function resolveProgramStudyByCodeOrName(value) {
  const keyword = String(value || '').trim();
  if (!keyword) {
    return {
      programStudyId: null,
      programStudi: null
    };
  }

  const programStudy = await ProgramStudy.findOne({
    where: {
      [Op.or]: [
        { code: keyword },
        { name: keyword }
      ]
    }
  });

  if (!programStudy) {
    const error = new Error(`Program studi "${keyword}" tidak ditemukan.`);
    error.statusCode = 404;
    throw error;
  }

  return {
    programStudyId: programStudy.id,
    programStudi: programStudy.name
  };
}

async function createUserAccount(payload) {
  const fullName = String(payload.fullName || payload.nama_lengkap || '').trim();
  const role = String(payload.role || 'mahasiswa').trim().toLowerCase();
  const validRoles = ['admin', 'dosen', 'mahasiswa'];
  const email = payload.email ? String(payload.email).trim().toLowerCase() : null;
  const phone = payload.phone ? String(payload.phone).trim() : null;

  if (!fullName) {
    const error = new Error('Nama lengkap wajib diisi.');
    error.statusCode = 400;
    throw error;
  }

  if (!validRoles.includes(role)) {
    const error = new Error('Role harus admin, dosen, atau mahasiswa.');
    error.statusCode = 400;
    throw error;
  }

  let selectedProgramStudy = { programStudyId: null, programStudi: null };
  if (role !== 'admin') {
    if (payload.programStudyId) {
      selectedProgramStudy = await resolveProgramStudy(payload.programStudyId, payload.programStudi);
    } else {
      selectedProgramStudy = await resolveProgramStudyByCodeOrName(payload.kode_prodi || payload.programStudi || payload.program_studi);
    }

    if (!selectedProgramStudy.programStudyId) {
      const error = new Error('Program studi wajib dipilih untuk akun dosen dan mahasiswa.');
      error.statusCode = 400;
      throw error;
    }
  }

  const username = payload.username
    ? String(payload.username).trim().toLowerCase()
    : await uniqueUsernameFromName(fullName);
  const plainPassword = payload.password ? String(payload.password) : passwordFromName(fullName);

  const exists = await User.findOne({ where: { username } });
  if (exists) {
    const error = new Error(`Username "${username}" sudah digunakan.`);
    error.statusCode = 409;
    throw error;
  }

  if (email) {
    const emailExists = await User.findOne({ where: { email } });
    if (emailExists) {
      const error = new Error(`Email "${email}" sudah digunakan.`);
      error.statusCode = 409;
      throw error;
    }
  }

  const user = await User.create({
    username,
    password: await bcrypt.hash(plainPassword, 10),
    fullName,
    role,
    email,
    phone,
    nim: payload.nim ? String(payload.nim).trim() : null,
    nidn: payload.nidn ? String(payload.nidn).trim() : null,
    ...selectedProgramStudy
  });

  const saved = await User.findByPk(user.id, { include: [{ model: ProgramStudy }] });
  return {
    user: saved,
    credentials: {
      username,
      password: plainPassword
    }
  };
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, app: 'J4LS ACADEMY' });
});

app.post(
  '/api/auth/login',
  asyncHandler(async (req, res) => {
    const identifier = String(req.body.username || req.body.email || '').trim();
    const { password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ message: 'Email atau username dan kata sandi wajib diisi.' });
    }

    const user = await User.findOne({
      where: {
        [Op.or]: [
          { username: identifier.toLowerCase() },
          { email: identifier.toLowerCase() }
        ]
      }
    });
    if (!user) {
      return res.status(401).json({ message: 'Email/username atau kata sandi salah.' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ message: 'Email/username atau kata sandi salah.' });
    }

    const token = signToken(user);
    res.json({
      message: 'Login berhasil.',
      token,
      user: serializeUser(user)
    });
  })
);

app.post(
  '/api/auth/register',
  asyncHandler(async (req, res) => {
    const {
      username,
      password,
      confirmPassword,
      fullName,
      email,
      role,
      phone,
      nim,
      nidn,
      programStudyId,
      programStudi,
      termsAccepted
    } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ message: 'Nama lengkap, email, dan kata sandi wajib diisi.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Kata sandi minimal 6 karakter.' });
    }

    if (confirmPassword !== undefined && String(password) !== String(confirmPassword)) {
      return res.status(400).json({ message: 'Konfirmasi kata sandi tidak sama.' });
    }

    if (!termsAccepted) {
      return res.status(400).json({ message: 'Anda harus menyetujui syarat dan ketentuan.' });
    }

    const registrationRole = String(role || 'mahasiswa').trim().toLowerCase();
    if (registrationRole !== 'admin' && !programStudyId && !programStudi) {
      return res.status(400).json({ message: 'Departemen atau program studi wajib diisi.' });
    }

    const created = await createUserAccount({
      username,
      password,
      fullName,
      role: registrationRole,
      email,
      phone,
      nim,
      nidn,
      programStudyId,
      programStudi
    });

    res.status(201).json({
      message: 'Akun berhasil dibuat.',
      token: signToken(created.user),
      user: serializeUser(created.user),
      credentials: created.credentials
    });
  })
);

app.post(
  '/api/auth/forgot-password',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ message: 'Email wajib diisi.' });
    }

    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.json({ message: 'Jika email terdaftar, kode reset sudah dikirim.' });
    }

    await PasswordResetCode.update(
      { usedAt: new Date() },
      {
        where: {
          email,
          usedAt: null,
          expiresAt: { [Op.gt]: new Date() }
        }
      }
    );

    const code = generateResetCode();
    await PasswordResetCode.create({
      email,
      code,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000)
    });

    await sendPasswordResetEmail(email, code);
    res.json({ message: 'Jika email terdaftar, kode reset sudah dikirim.' });
  })
);

app.post(
  '/api/auth/reset-password',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const code = String(req.body.code || '').trim();
    const password = String(req.body.password || '');
    const confirmPassword = String(req.body.confirmPassword || '');

    if (!email || !code || !password || !confirmPassword) {
      return res.status(400).json({ message: 'Email, kode, password baru, dan konfirmasi password wajib diisi.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password baru minimal 6 karakter.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Konfirmasi password tidak sama.' });
    }

    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(404).json({ message: 'Akun dengan email tersebut tidak ditemukan.' });
    }

    const resetCode = await PasswordResetCode.findOne({
      where: {
        email,
        code,
        usedAt: null,
        expiresAt: { [Op.gt]: new Date() }
      },
      order: [['createdAt', 'DESC']]
    });
    if (!resetCode) {
      return res.status(400).json({ message: 'Kode reset tidak valid atau sudah kedaluwarsa.' });
    }

    await user.update({
      password: await bcrypt.hash(password, 10)
    });
    await resetCode.update({ usedAt: new Date() });

    res.json({ message: 'Password berhasil diperbarui. Silakan login dengan password baru.' });
  })
);

app.get(
  '/api/auth/me',
  authRequired,
  asyncHandler(async (req, res) => {
    const user = await currentUser(req);
    if (!user) return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    res.json({ user: serializeUser(user) });
  })
);

app.get(
  '/api/dashboard',
  authRequired,
  asyncHandler(async (req, res) => {
    const user = await currentUser(req);
    if (!user) return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    const data = await loadDashboardPayload(user);
    res.json(data);
  })
);

app.get(
  '/api/program-studies',
  asyncHandler(async (req, res) => {
    const where = req.headers.authorization ? {} : { isActive: true };
    const programStudies = await ProgramStudy.findAll({ where, order: [['name', 'ASC']] });
    res.json(programStudies.map(serializeProgramStudy));
  })
);

app.post(
  '/api/program-studies',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const { code, name, faculty, isActive } = req.body;
    if (!code || !name) {
      return res.status(400).json({ message: 'Kode dan nama program studi wajib diisi.' });
    }

    const programStudy = await ProgramStudy.create({
      code: String(code).trim().toUpperCase(),
      name: String(name).trim(),
      faculty: faculty ? String(faculty).trim() : null,
      isActive: isActive !== undefined ? Boolean(isActive) : true
    });

    res.status(201).json({
      message: 'Program studi berhasil ditambahkan.',
      programStudy: serializeProgramStudy(programStudy)
    });
  })
);

app.put(
  '/api/program-studies/:id',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const programStudy = await ProgramStudy.findByPk(req.params.id);
    if (!programStudy) {
      return res.status(404).json({ message: 'Program studi tidak ditemukan.' });
    }

    const { code, name, faculty, isActive } = req.body;
    await programStudy.update({
      code: code ? String(code).trim().toUpperCase() : programStudy.code,
      name: name ? String(name).trim() : programStudy.name,
      faculty: faculty !== undefined ? String(faculty).trim() : programStudy.faculty,
      isActive: isActive !== undefined ? Boolean(isActive) : programStudy.isActive
    });

    await User.update(
      { programStudi: programStudy.name },
      { where: { programStudyId: programStudy.id } }
    );

    res.json({
      message: 'Program studi berhasil diperbarui.',
      programStudy: serializeProgramStudy(programStudy)
    });
  })
);

app.delete(
  '/api/program-studies/:id',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const programStudy = await ProgramStudy.findByPk(req.params.id);
    if (!programStudy) {
      return res.status(404).json({ message: 'Program studi tidak ditemukan.' });
    }

    const usedByUsers = await User.count({ where: { programStudyId: programStudy.id } });
    if (usedByUsers > 0) {
      return res.status(409).json({ message: 'Program studi masih dipakai akun pengguna dan tidak bisa dihapus.' });
    }

    await programStudy.destroy();
    res.json({ message: 'Program studi berhasil dihapus.' });
  })
);

app.get(
  '/api/reports/:studentId',
  authRequired,
  asyncHandler(async (req, res) => {
    const user = await currentUser(req);
    const student = await User.findByPk(req.params.studentId, {
      attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'],
      include: [{ model: ProgramStudy }]
    });

    if (!student || student.role !== 'mahasiswa') {
      return res.status(404).json({ message: 'Mahasiswa tidak ditemukan.' });
    }

    if (user.role === 'mahasiswa' && user.id !== student.id) {
      return res.status(403).json({ message: 'Anda hanya bisa melihat rapor sendiri.' });
    }

    const submissions = await KrsSubmission.findAll({
      where: { studentId: student.id },
      include: [
        { model: User, as: 'Student', attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'], include: [{ model: ProgramStudy }] },
        { model: AcademicClass, as: 'ClassGroup' },
        { model: Course, as: 'Course', include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] },
        { model: User, as: 'Validator', attributes: ['id', 'username', 'fullName', 'role'] },
        { model: Grade }
      ],
      order: [['createdAt', 'DESC']]
    });

    const grades = await Grade.findAll({
      include: [{ model: KrsSubmission, as: 'KrsSubmission', where: { studentId: student.id }, include: [{ model: Course, as: 'Course' }, { model: AcademicClass, as: 'ClassGroup' }] }]
    });

    const report = computeReport(
      submissions.map(serializeSubmission),
      grades.map(serializeGrade),
      serializeUser(student)
    );

    res.json(report);
  })
);

app.get(
  '/api/users',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const users = await User.findAll({ include: [{ model: ProgramStudy }], order: [['role', 'ASC'], ['fullName', 'ASC']] });
    res.json(users.map(serializeUser));
  })
);

app.post(
  '/api/users',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const result = await createUserAccount(req.body);
    res.status(201).json({
      message: 'Akun berhasil dibuat. Username dan kata sandi dibuat otomatis dari nama lengkap.',
      user: serializeUser(result.user),
      credentials: result.credentials
    });
  })
);

app.post(
  '/api/users/import',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    if (!rows.length) {
      return res.status(400).json({ message: 'File Excel tidak berisi data pengguna.' });
    }

    if (rows.length > 500) {
      return res.status(400).json({ message: 'Maksimal import 500 akun dalam satu file.' });
    }

    const created = [];
    const failed = [];

    for (const [index, row] of rows.entries()) {
      try {
        const result = await createUserAccount(row);
        created.push({
          row: index + 2,
          user: serializeUser(result.user),
          credentials: result.credentials
        });
      } catch (error) {
        failed.push({
          row: index + 2,
          name: row.fullName || row.nama_lengkap || '-',
          message: error.message
        });
      }
    }

    res.status(200).json({
      message: `${created.length} akun berhasil diimport, ${failed.length} baris gagal.`,
      created,
      failed
    });
  })
);

app.put(
  '/api/users/:id',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: 'Akun tidak ditemukan.' });

    const { username, password, fullName, role, email, nim, nidn, programStudyId, programStudi } = req.body;
    const targetRole = role || user.role;
    if (targetRole !== 'admin' && ((programStudyId !== undefined && !programStudyId) || (programStudyId === undefined && !user.programStudyId))) {
      return res.status(400).json({ message: 'Program studi wajib dipilih untuk akun dosen dan mahasiswa.' });
    }

    const selectedProgramStudy = programStudyId !== undefined
      ? await resolveProgramStudy(programStudyId, programStudi)
      : {
          programStudyId: user.programStudyId,
          programStudi: programStudi !== undefined ? String(programStudi).trim() : user.programStudi
        };

    await user.update({
      username: username ? String(username).trim() : user.username,
      password: password ? await bcrypt.hash(password, 10) : user.password,
      fullName: fullName ? String(fullName).trim() : user.fullName,
      role: role || user.role,
      email: email !== undefined ? String(email).trim() : user.email,
      nim: nim !== undefined ? String(nim).trim() : user.nim,
      nidn: nidn !== undefined ? String(nidn).trim() : user.nidn,
      ...selectedProgramStudy
    });

    const saved = await User.findByPk(user.id, { include: [{ model: ProgramStudy }] });
    res.json({ message: 'Akun berhasil diperbarui.', user: serializeUser(saved) });
  })
);

app.delete(
  '/api/users/:id',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    await user.destroy();
    res.json({ message: 'Akun berhasil dihapus.' });
  })
);

app.get(
  '/api/classes',
  authRequired,
  asyncHandler(async (req, res) => {
    const classes = await AcademicClass.findAll({
      include: [{ model: User, as: 'Advisor', attributes: ['id', 'username', 'fullName', 'role'] }],
      order: [['academicYear', 'DESC'], ['name', 'ASC']]
    });
    res.json(classes.map(serializeClass));
  })
);

app.post(
  '/api/classes',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const { name, academicYear, semester, description, advisorId } = req.body;
    if (!name || !academicYear || !semester) {
      return res.status(400).json({ message: 'Nama kelas, tahun akademik, dan semester wajib diisi.' });
    }

    const item = await AcademicClass.create({
      name: String(name).trim(),
      academicYear: String(academicYear).trim(),
      semester,
      description: description ? String(description).trim() : null,
      advisorId: advisorId || null
    });

    const saved = await AcademicClass.findByPk(item.id, { include: [{ model: User, as: 'Advisor', attributes: ['id', 'username', 'fullName', 'role'] }] });
    res.status(201).json({ message: 'Kelas berhasil ditambahkan.', classGroup: serializeClass(saved) });
  })
);

app.put(
  '/api/classes/:id',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const item = await AcademicClass.findByPk(req.params.id);
    if (!item) return res.status(404).json({ message: 'Kelas tidak ditemukan.' });

    const { name, academicYear, semester, description, advisorId } = req.body;
    await item.update({
      name: name ? String(name).trim() : item.name,
      academicYear: academicYear ? String(academicYear).trim() : item.academicYear,
      semester: semester || item.semester,
      description: description !== undefined ? String(description).trim() : item.description,
      advisorId: advisorId !== undefined ? advisorId || null : item.advisorId
    });

    const saved = await AcademicClass.findByPk(item.id, { include: [{ model: User, as: 'Advisor', attributes: ['id', 'username', 'fullName', 'role'] }] });
    res.json({ message: 'Kelas berhasil diperbarui.', classGroup: serializeClass(saved) });
  })
);

app.delete(
  '/api/classes/:id',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const item = await AcademicClass.findByPk(req.params.id);
    if (!item) return res.status(404).json({ message: 'Kelas tidak ditemukan.' });
    await item.destroy();
    res.json({ message: 'Kelas berhasil dihapus.' });
  })
);

app.get(
  '/api/courses',
  authRequired,
  asyncHandler(async (req, res) => {
    const courses = await Course.findAll({
      include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }],
      order: [['code', 'ASC']]
    });
    res.json(courses.map(serializeCourse));
  })
);

app.post(
  '/api/courses',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const { code, name, credits, semester, description, lecturerId } = req.body;
    if (!code || !name) {
      return res.status(400).json({ message: 'Kode dan nama mata kuliah wajib diisi.' });
    }

    const item = await Course.create({
      code: String(code).trim(),
      name: String(name).trim(),
      credits: toNumber(credits) || 3,
      semester: toNumber(semester) || 1,
      description: description ? String(description).trim() : null,
      lecturerId: lecturerId || null
    });

    const saved = await Course.findByPk(item.id, { include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] });
    res.status(201).json({ message: 'Mata kuliah berhasil ditambahkan.', course: serializeCourse(saved) });
  })
);

app.put(
  '/api/courses/:id',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const item = await Course.findByPk(req.params.id);
    if (!item) return res.status(404).json({ message: 'Mata kuliah tidak ditemukan.' });

    const { code, name, credits, semester, description, lecturerId } = req.body;
    await item.update({
      code: code ? String(code).trim() : item.code,
      name: name ? String(name).trim() : item.name,
      credits: credits !== undefined ? toNumber(credits) : item.credits,
      semester: semester !== undefined ? toNumber(semester) : item.semester,
      description: description !== undefined ? String(description).trim() : item.description,
      lecturerId: lecturerId !== undefined ? lecturerId || null : item.lecturerId
    });

    const saved = await Course.findByPk(item.id, { include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] });
    res.json({ message: 'Mata kuliah berhasil diperbarui.', course: serializeCourse(saved) });
  })
);

app.delete(
  '/api/courses/:id',
  authRequired,
  roleGuard('admin'),
  asyncHandler(async (req, res) => {
    const item = await Course.findByPk(req.params.id);
    if (!item) return res.status(404).json({ message: 'Mata kuliah tidak ditemukan.' });
    await item.destroy();
    res.json({ message: 'Mata kuliah berhasil dihapus.' });
  })
);

app.get(
  '/api/courses/:id/activities',
  authRequired,
  asyncHandler(async (req, res) => {
    const user = await currentUser(req);
    await findCourseForAccess(req.params.id, user);

    const responseInclude = {
      model: ActivityResponse,
      as: 'Responses',
      include: [
        { model: User, as: 'Student', attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'], include: [{ model: ProgramStudy }] },
        { model: User, as: 'Reviewer', attributes: ['id', 'username', 'fullName', 'role'] }
      ]
    };

    if (user.role === 'mahasiswa') {
      responseInclude.where = { studentId: user.id };
      responseInclude.required = false;
    }

    const activities = await CourseActivity.findAll({
      where: {
        courseId: req.params.id,
        ...(user.role === 'mahasiswa' ? { isPublished: true } : {})
      },
      include: [
        { model: User, as: 'Creator', attributes: ['id', 'username', 'fullName', 'role'] },
        responseInclude
      ],
      order: [
        ['createdAt', 'DESC'],
        ['id', 'DESC']
      ]
    });

    res.json(activities.map((item) => serializeCourseActivity(item, user)));
  })
);

app.post(
  '/api/courses/:id/activities',
  authRequired,
  roleGuard('admin', 'dosen'),
  asyncHandler(async (req, res) => {
    await findCourseForAccess(req.params.id, req.user, 'manage');

    const { type, title, description, resourceUrl, youtubeUrl, dueAt, isPublished } = req.body;
    const activityType = String(type || 'materi').trim();
    if (!['materi', 'video', 'absensi', 'tugas', 'uts', 'uas'].includes(activityType)) {
      return res.status(400).json({ message: 'Jenis aktivitas tidak valid.' });
    }
    if (!title) {
      return res.status(400).json({ message: 'Judul aktivitas wajib diisi.' });
    }

    const item = await CourseActivity.create({
      courseId: req.params.id,
      type: activityType,
      title: String(title).trim(),
      description: description ? String(description).trim() : null,
      resourceUrl: cleanUrl(resourceUrl),
      youtubeUrl: cleanUrl(youtubeUrl),
      dueAt: parseOptionalDate(dueAt),
      isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
      createdById: req.user.id
    });

    const saved = await CourseActivity.findByPk(item.id, {
      include: [
        { model: User, as: 'Creator', attributes: ['id', 'username', 'fullName', 'role'] },
        { model: ActivityResponse, as: 'Responses' }
      ]
    });
    res.status(201).json({ message: 'Aktivitas mata kuliah berhasil disimpan.', activity: serializeCourseActivity(saved, req.user) });
  })
);

app.put(
  '/api/course-activities/:id',
  authRequired,
  roleGuard('admin', 'dosen'),
  asyncHandler(async (req, res) => {
    const activity = await findActivityForAccess(req.params.id, req.user, 'manage');
    const { type, title, description, resourceUrl, youtubeUrl, dueAt, isPublished } = req.body;
    const activityType = type ? String(type).trim() : activity.type;
    if (!['materi', 'video', 'absensi', 'tugas', 'uts', 'uas'].includes(activityType)) {
      return res.status(400).json({ message: 'Jenis aktivitas tidak valid.' });
    }

    await activity.update({
      type: activityType,
      title: title ? String(title).trim() : activity.title,
      description: description !== undefined ? String(description).trim() : activity.description,
      resourceUrl: resourceUrl !== undefined ? cleanUrl(resourceUrl) : activity.resourceUrl,
      youtubeUrl: youtubeUrl !== undefined ? cleanUrl(youtubeUrl) : activity.youtubeUrl,
      dueAt: dueAt !== undefined ? parseOptionalDate(dueAt) : activity.dueAt,
      isPublished: isPublished !== undefined ? Boolean(isPublished) : activity.isPublished
    });

    const saved = await CourseActivity.findByPk(activity.id, {
      include: [
        { model: User, as: 'Creator', attributes: ['id', 'username', 'fullName', 'role'] },
        { model: ActivityResponse, as: 'Responses' }
      ]
    });
    res.json({ message: 'Aktivitas mata kuliah berhasil diperbarui.', activity: serializeCourseActivity(saved, req.user) });
  })
);

app.delete(
  '/api/course-activities/:id',
  authRequired,
  roleGuard('admin', 'dosen'),
  asyncHandler(async (req, res) => {
    const activity = await findActivityForAccess(req.params.id, req.user, 'manage');
    await activity.destroy();
    res.json({ message: 'Aktivitas mata kuliah berhasil dihapus.' });
  })
);

app.post(
  '/api/course-activities/:id/responses',
  authRequired,
  roleGuard('mahasiswa'),
  asyncHandler(async (req, res) => {
    const activity = await findActivityForAccess(req.params.id, req.user, 'respond');
    if (!activity.isPublished) {
      return res.status(403).json({ message: 'Aktivitas ini belum dipublikasikan.' });
    }

    const { responseText, fileUrl, photoUrl, status, locationLabel, latitude, longitude } = req.body;
    const responseStatus = activity.type === 'absensi' ? (status || 'present') : 'submitted';
    if (!['submitted', 'present', 'late', 'reviewed'].includes(responseStatus)) {
      return res.status(400).json({ message: 'Status respons tidak valid.' });
    }

    const normalizedFileUrl = cleanUrl(fileUrl);
    const normalizedPhotoUrl = cleanUrl(photoUrl);
    const normalizedLocationLabel = String(locationLabel || '').trim();
    const normalizedLatitude = latitude !== undefined && latitude !== '' ? Number(latitude) : null;
    const normalizedLongitude = longitude !== undefined && longitude !== '' ? Number(longitude) : null;

    if (activity.type === 'absensi') {
      if (!normalizedPhotoUrl) {
        return res.status(400).json({ message: 'Foto kehadiran wajib diunggah untuk absensi.' });
      }
      if (!normalizedLocationLabel || !Number.isFinite(normalizedLatitude) || !Number.isFinite(normalizedLongitude)) {
        return res.status(400).json({ message: 'Lokasi otomatis wajib tersedia sebelum absensi disimpan.' });
      }
    }

    await ActivityResponse.upsert({
      activityId: activity.id,
      studentId: req.user.id,
      responseText: responseText ? String(responseText).trim() : null,
      fileUrl: normalizedFileUrl,
      photoUrl: normalizedPhotoUrl,
      locationLabel: normalizedLocationLabel || null,
      latitude: Number.isFinite(normalizedLatitude) ? normalizedLatitude : null,
      longitude: Number.isFinite(normalizedLongitude) ? normalizedLongitude : null,
      status: responseStatus
    });

    const saved = await ActivityResponse.findOne({
      where: { activityId: activity.id, studentId: req.user.id },
      include: [
        { model: User, as: 'Student', attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'], include: [{ model: ProgramStudy }] },
        { model: User, as: 'Reviewer', attributes: ['id', 'username', 'fullName', 'role'] }
      ]
    });

    res.status(201).json({ message: activity.type === 'absensi' ? 'Absensi berhasil dikirim.' : 'Respons berhasil dikirim.', response: serializeActivityResponse(saved) });
  })
);

app.put(
  '/api/activity-responses/:id/review',
  authRequired,
  roleGuard('admin', 'dosen'),
  asyncHandler(async (req, res) => {
    const response = await ActivityResponse.findByPk(req.params.id, {
      include: [{ model: CourseActivity, as: 'Activity' }]
    });
    if (!response) return res.status(404).json({ message: 'Respons mahasiswa tidak ditemukan.' });

    await findActivityForAccess(response.activityId, req.user, 'manage');

    const { score, feedback } = req.body;
    await response.update({
      score: score !== undefined && score !== '' ? toNumber(score) : response.score,
      feedback: feedback !== undefined ? String(feedback).trim() : response.feedback,
      status: 'reviewed',
      reviewedById: req.user.id
    });

    const saved = await ActivityResponse.findByPk(response.id, {
      include: [
        { model: User, as: 'Student', attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'], include: [{ model: ProgramStudy }] },
        { model: User, as: 'Reviewer', attributes: ['id', 'username', 'fullName', 'role'] }
      ]
    });

    res.json({ message: 'Respons mahasiswa berhasil direview.', response: serializeActivityResponse(saved) });
  })
);

app.get(
  '/api/krs',
  authRequired,
  asyncHandler(async (req, res) => {
    const user = await currentUser(req);
    const where = user.role === 'mahasiswa' ? { studentId: user.id } : {};
    const submissions = await KrsSubmission.findAll({
      where,
      include: [
        { model: User, as: 'Student', attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'], include: [{ model: ProgramStudy }] },
        { model: AcademicClass, as: 'ClassGroup', include: [{ model: User, as: 'Advisor', attributes: ['id', 'username', 'fullName', 'role'] }] },
        { model: Course, as: 'Course', include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] },
        { model: User, as: 'Validator', attributes: ['id', 'username', 'fullName', 'role'] },
        { model: Grade }
      ],
      order: [['createdAt', 'DESC']]
    });
    res.json(submissions.map(serializeSubmission));
  })
);

app.post(
  '/api/krs',
  authRequired,
  asyncHandler(async (req, res) => {
    const user = await currentUser(req);
    if (user.role !== 'mahasiswa' && user.role !== 'admin') {
      return res.status(403).json({ message: 'Hanya mahasiswa yang dapat mengajukan KRS.' });
    }

    const { classId, courseId, semester, academicYear, note, pdfPath } = req.body;
    if (!classId || !courseId || !semester || !academicYear) {
      return res.status(400).json({ message: 'Kelas, mata kuliah, semester, dan tahun akademik wajib diisi.' });
    }

    if (user.role === 'mahasiswa' && !pdfPath) {
      return res.status(400).json({ message: 'File PDF KRS wajib diunggah.' });
    }

    if (pdfPath && !/^https?:\/\/.+/i.test(String(pdfPath).trim())) {
      return res.status(400).json({ message: 'URL file KRS tidak valid.' });
    }

    const submission = await KrsSubmission.create({
      studentId: user.role === 'mahasiswa' ? user.id : toNumber(req.body.studentId) || user.id,
      classId,
      courseId,
      semester,
      academicYear,
      note: note ? String(note).trim() : null,
      pdfPath: pdfPath ? String(pdfPath).trim() : null,
      status: 'pending'
    });

    const saved = await KrsSubmission.findByPk(submission.id, {
      include: [
        { model: User, as: 'Student', attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'], include: [{ model: ProgramStudy }] },
        { model: AcademicClass, as: 'ClassGroup', include: [{ model: User, as: 'Advisor', attributes: ['id', 'username', 'fullName', 'role'] }] },
        { model: Course, as: 'Course', include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] },
        { model: User, as: 'Validator', attributes: ['id', 'username', 'fullName', 'role'] },
        { model: Grade }
      ]
    });

    res.status(201).json({
      message: 'KRS berhasil dikirim.',
      submission: serializeSubmission(saved)
    });
  })
);

app.put(
  '/api/krs/:id/validate',
  authRequired,
  roleGuard('admin', 'dosen'),
  asyncHandler(async (req, res) => {
    const submission = await KrsSubmission.findByPk(req.params.id);
    if (!submission) return res.status(404).json({ message: 'KRS tidak ditemukan.' });

    const { status, note } = req.body;
    if (!['pending', 'validated', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status tidak valid.' });
    }

    await submission.update({
      status,
      note: note !== undefined ? String(note).trim() : submission.note,
      validatedById: req.user.id
    });

    const saved = await KrsSubmission.findByPk(submission.id, {
      include: [
        { model: User, as: 'Student', attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'], include: [{ model: ProgramStudy }] },
        { model: AcademicClass, as: 'ClassGroup', include: [{ model: User, as: 'Advisor', attributes: ['id', 'username', 'fullName', 'role'] }] },
        { model: Course, as: 'Course', include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] },
        { model: User, as: 'Validator', attributes: ['id', 'username', 'fullName', 'role'] },
        { model: Grade }
      ]
    });

    res.json({ message: 'Status KRS berhasil diperbarui.', submission: serializeSubmission(saved) });
  })
);

app.delete(
  '/api/krs/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    const user = await currentUser(req);
    const submission = await KrsSubmission.findByPk(req.params.id);
    if (!submission) return res.status(404).json({ message: 'KRS tidak ditemukan.' });

    if (user.role !== 'admin' && user.role !== 'dosen' && submission.studentId !== user.id) {
      return res.status(403).json({ message: 'Anda tidak memiliki akses untuk menghapus data ini.' });
    }

    await submission.destroy();
    res.json({ message: 'KRS berhasil dihapus.' });
  })
);

app.get(
  '/api/grades',
  authRequired,
  asyncHandler(async (req, res) => {
    const user = await currentUser(req);
    const grades = await Grade.findAll({
      include: [
        {
          model: KrsSubmission,
          as: 'KrsSubmission',
          include: [
            { model: User, as: 'Student', attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'], include: [{ model: ProgramStudy }] },
            { model: Course, as: 'Course', include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] },
            { model: AcademicClass, as: 'ClassGroup' }
          ]
        },
        { model: User, as: 'Grader', attributes: ['id', 'username', 'fullName', 'role'] }
      ],
      order: [['updatedAt', 'DESC']]
    });

    const list = grades
      .map(serializeGrade)
      .filter((item) => {
        if (user.role === 'admin') return true;
        if (user.role === 'dosen') return item.course?.lecturerId === user.id;
        return item.student?.id === user.id;
      });

    res.json(list);
  })
);

app.post(
  '/api/grades',
  authRequired,
  roleGuard('admin', 'dosen'),
  asyncHandler(async (req, res) => {
    const {
      krsSubmissionId,
      attendanceScore,
      assignmentScore,
      midtermScore,
      finalScore,
      notes
    } = req.body;

    if (!krsSubmissionId) {
      return res.status(400).json({ message: 'KRS wajib dipilih.' });
    }

    const submission = await KrsSubmission.findByPk(krsSubmissionId, {
      include: [{ model: Course, as: 'Course' }]
    });
    if (!submission) return res.status(404).json({ message: 'KRS tidak ditemukan.' });

    if (req.user.role === 'dosen' && submission.Course?.lecturerId !== req.user.id) {
      return res.status(403).json({ message: 'Anda hanya dapat mengisi nilai mata kuliah sendiri.' });
    }

    const existingGrade = await Grade.findOne({ where: { krsSubmissionId } });
    if (submission.status !== 'validated' && !existingGrade) {
      return res.status(400).json({ message: 'Nilai hanya bisa diinput untuk KRS yang sudah divalidasi.' });
    }

    const totalScore = Number(
      (
        toNumber(attendanceScore) * 0.15 +
        toNumber(assignmentScore) * 0.25 +
        toNumber(midtermScore) * 0.3 +
        toNumber(finalScore) * 0.3
      ).toFixed(2)
    );

    const item = await Grade.upsert(
      {
        krsSubmissionId,
        attendanceScore: toNumber(attendanceScore),
        assignmentScore: toNumber(assignmentScore),
        midtermScore: toNumber(midtermScore),
        finalScore: toNumber(finalScore),
        totalScore,
        gradeLetter: gradeLetter(totalScore),
        notes: notes ? String(notes).trim() : null,
        gradedById: req.user.id
      },
      { returning: true }
    );

    const saved = await Grade.findOne({
      where: { krsSubmissionId },
      include: [
        {
          model: KrsSubmission,
          as: 'KrsSubmission',
          include: [
            { model: User, as: 'Student', attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'], include: [{ model: ProgramStudy }] },
            { model: Course, as: 'Course', include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] },
            { model: AcademicClass, as: 'ClassGroup' }
          ]
        },
        { model: User, as: 'Grader', attributes: ['id', 'username', 'fullName', 'role'] }
      ]
    });

    res.status(201).json({
      message: 'Nilai berhasil disimpan.',
      grade: serializeGrade(saved)
    });
  })
);

app.put(
  '/api/grades/:id',
  authRequired,
  roleGuard('admin', 'dosen'),
  asyncHandler(async (req, res) => {
    const item = await Grade.findByPk(req.params.id, {
      include: [{ model: KrsSubmission, as: 'KrsSubmission', include: [{ model: Course, as: 'Course' }] }]
    });
    if (!item) return res.status(404).json({ message: 'Nilai tidak ditemukan.' });

    if (req.user.role === 'dosen' && item.KrsSubmission?.Course?.lecturerId !== req.user.id) {
      return res.status(403).json({ message: 'Anda hanya dapat mengubah nilai mata kuliah sendiri.' });
    }

    const { attendanceScore, assignmentScore, midtermScore, finalScore, notes } = req.body;
    const totalScore = Number(
      (
        toNumber(attendanceScore ?? item.attendanceScore) * 0.15 +
        toNumber(assignmentScore ?? item.assignmentScore) * 0.25 +
        toNumber(midtermScore ?? item.midtermScore) * 0.3 +
        toNumber(finalScore ?? item.finalScore) * 0.3
      ).toFixed(2)
    );

    await item.update({
      attendanceScore: attendanceScore !== undefined ? toNumber(attendanceScore) : item.attendanceScore,
      assignmentScore: assignmentScore !== undefined ? toNumber(assignmentScore) : item.assignmentScore,
      midtermScore: midtermScore !== undefined ? toNumber(midtermScore) : item.midtermScore,
      finalScore: finalScore !== undefined ? toNumber(finalScore) : item.finalScore,
      totalScore,
      gradeLetter: gradeLetter(totalScore),
      notes: notes !== undefined ? String(notes).trim() : item.notes,
      gradedById: req.user.id
    });

    const saved = await Grade.findByPk(item.id, {
      include: [
        {
          model: KrsSubmission,
          as: 'KrsSubmission',
          include: [
            { model: User, as: 'Student', attributes: ['id', 'username', 'fullName', 'role', 'email', 'nim', 'nidn', 'programStudyId', 'programStudi'], include: [{ model: ProgramStudy }] },
            { model: Course, as: 'Course', include: [{ model: User, as: 'Lecturer', attributes: ['id', 'username', 'fullName', 'role'] }] },
            { model: AcademicClass, as: 'ClassGroup' }
          ]
        },
        { model: User, as: 'Grader', attributes: ['id', 'username', 'fullName', 'role'] }
      ]
    });

    res.json({ message: 'Nilai berhasil diperbarui.', grade: serializeGrade(saved) });
  })
);

app.delete(
  '/api/grades/:id',
  authRequired,
  roleGuard('admin', 'dosen'),
  asyncHandler(async (req, res) => {
    const item = await Grade.findByPk(req.params.id);
    if (!item) return res.status(404).json({ message: 'Nilai tidak ditemukan.' });
    await item.destroy();
    res.json({ message: 'Nilai berhasil dihapus.' });
  })
);

app.get(
  '/api/announcements',
  authRequired,
  asyncHandler(async (req, res) => {
    const user = await currentUser(req);
    const list = await Announcement.findAll({
      include: [{ model: User, as: 'Creator', attributes: ['id', 'username', 'fullName', 'role'] }],
      order: [['createdAt', 'DESC']]
    });
    res.json(
      list
        .map(serializeAnnouncement)
        .filter((item) => item.audience === 'semua' || item.audience === user.role)
    );
  })
);

app.post(
  '/api/announcements',
  authRequired,
  roleGuard('admin', 'dosen'),
  asyncHandler(async (req, res) => {
    const { title, content, audience, attachmentUrl, attachmentName } = req.body;
    if (!title || !content) {
      return res.status(400).json({ message: 'Judul dan isi pengumuman wajib diisi.' });
    }

    const item = await Announcement.create({
      title: String(title).trim(),
      content: String(content).trim(),
      attachmentUrl: attachmentUrl ? String(attachmentUrl).trim() : null,
      attachmentName: attachmentName ? String(attachmentName).trim() : null,
      audience: audience || 'semua',
      createdById: req.user.id
    });

    const saved = await Announcement.findByPk(item.id, {
      include: [{ model: User, as: 'Creator', attributes: ['id', 'username', 'fullName', 'role'] }]
    });
    res.status(201).json({ message: 'Pengumuman berhasil disimpan.', announcement: serializeAnnouncement(saved) });
  })
);

app.put(
  '/api/announcements/:id',
  authRequired,
  roleGuard('admin', 'dosen'),
  asyncHandler(async (req, res) => {
    const item = await Announcement.findByPk(req.params.id);
    if (!item) return res.status(404).json({ message: 'Pengumuman tidak ditemukan.' });

    const { title, content, audience, attachmentUrl, attachmentName } = req.body;
    await item.update({
      title: title ? String(title).trim() : item.title,
      content: content ? String(content).trim() : item.content,
      attachmentUrl: attachmentUrl !== undefined ? (attachmentUrl ? String(attachmentUrl).trim() : null) : item.attachmentUrl,
      attachmentName: attachmentName !== undefined ? (attachmentName ? String(attachmentName).trim() : null) : item.attachmentName,
      audience: audience || item.audience
    });

    const saved = await Announcement.findByPk(item.id, {
      include: [{ model: User, as: 'Creator', attributes: ['id', 'username', 'fullName', 'role'] }]
    });
    res.json({ message: 'Pengumuman berhasil diperbarui.', announcement: serializeAnnouncement(saved) });
  })
);

app.delete(
  '/api/announcements/:id',
  authRequired,
  roleGuard('admin', 'dosen'),
  asyncHandler(async (req, res) => {
    const item = await Announcement.findByPk(req.params.id);
    if (!item) return res.status(404).json({ message: 'Pengumuman tidak ditemukan.' });
    await item.destroy();
    res.json({ message: 'Pengumuman berhasil dihapus.' });
  })
);

app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(error.statusCode || 500).json({
    message: error.message || 'Terjadi kesalahan pada server.'
  });
});

async function start() {
  try {
    await ensureDatabase();
    await sequelize.authenticate();
    await sequelize.sync();
    await ensureActivityResponseColumns();
    await ensureAnnouncementAttachmentColumns();
    await seedDefaults();

    app.listen(PORT, '127.0.0.1', () => {
      console.log(`Server running on http://127.0.0.1:${PORT}`);
    });
  } catch (error) {
    console.error('Gagal menjalankan server:', error);
    process.exit(1);
  }
}

start();
