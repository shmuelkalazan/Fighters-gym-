import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { connectDB } from "./config/db.js";
import { Branch } from "./models/branch.js";
import { Lesson } from "./models/lessons.js";
import { User, IUser, LANGUAGES } from "./models/user.js";

/**
 * Seed the database with demo data.
 *
 * 1. Bulk data: 10 branches, 5 admins, 15 trainers, 30 users and 300 lessons
 *    (one per day, from 5 months ago to 5 months ahead).
 * 2. Scenario data: named accounts and lessons that show every state the system
 *    can be in (full lesson, empty lesson, unlimited lesson, a user with no lessons,
 *    a trainer with only past lessons, a branch without a map location, ...).
 *    See the table printed at the end, or the README.
 *
 * Dates are relative to the moment the seed runs - run it again to refresh them.
 * The random choices use a fixed seed, so every run creates the same data.
 */

const { ObjectId } = mongoose.Types;
type Id = mongoose.Types.ObjectId;
type Role = IUser["role"];
type Language = (typeof LANGUAGES)[number];

const PASSWORD = "123456";

/* ---------- Deterministic random numbers (same data on every run) ---------- */

let randomState = 20260101;
const random = () => {
  // mulberry32
  randomState = (randomState + 0x6d2b79f5) | 0;
  let t = randomState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const randomInt = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)]!;
const shuffle = <T>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
};

/* ---------- Dates ---------- */

const pad = (n: number) => String(n).padStart(2, "0");
const toTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/**
 * The calendar day of a local moment, stored as UTC midnight -
 * the same format a trainer's lesson form sends ("YYYY-MM-DD")
 */
const dayOf = (d: Date) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));

const daysFromToday = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return dayOf(d);
};

const monthsAgo = (months: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return d;
};

/** One hour after "HH:mm", kept on the same day */
const oneHourAfter = (time: string) => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return h >= 23 ? "23:59" : `${pad(h + 1)}:${pad(m)}`;
};

/** A lesson that starts `hours` from now (negative = already started) */
const hoursFromNow = (hours: number) => {
  const start = new Date(Date.now() + hours * 60 * 60 * 1000);
  start.setMinutes(Math.floor(start.getMinutes() / 5) * 5, 0, 0);
  const startTime = toTime(start);
  return { date: dayOf(start), startTime, endTime: oneHourAfter(startTime) };
};

/* ---------- In-memory documents, linked to each other before inserting ---------- */

type SeedBranch = {
  _id: Id;
  name: string;
  address: string;
  phone: string;
  latitude?: number;
  longitude?: number;
  lessons: Id[];
};

type SeedUser = {
  _id: Id;
  name: string;
  email: string;
  password: string;
  role: Role;
  isPaid: boolean;
  preferredLanguage: Language;
  registrationDate: Date;
  lessons: Id[];
};

type SeedLesson = {
  _id: Id;
  title: string;
  description?: string | undefined;
  coachName: string;
  coachId: Id;
  branchId: Id;
  date: Date;
  startTime: string;
  endTime?: string | undefined;
  type?: string | undefined;
  students: Id[];
  maxParticipants?: number | undefined;
};

const branches: SeedBranch[] = [];
const users: SeedUser[] = [];
const lessons: SeedLesson[] = [];
let passwordHash = "";

const addBranch = (data: Omit<SeedBranch, "_id" | "lessons">) => {
  const branch: SeedBranch = { _id: new ObjectId(), lessons: [], ...data };
  branches.push(branch);
  return branch;
};

const addUser = (data: {
  name: string;
  email: string;
  role: Role;
  isPaid?: boolean;
  preferredLanguage?: Language;
  registrationDate?: Date;
}) => {
  const user: SeedUser = {
    _id: new ObjectId(),
    password: passwordHash,
    isPaid: false,
    preferredLanguage: "en",
    registrationDate: new Date(),
    lessons: [],
    ...data,
  };
  users.push(user);
  return user;
};

/** Create a lesson and link it to its branch, coach and students */
const addLesson = (data: {
  title: string;
  coach: SeedUser;
  branch: SeedBranch;
  date: Date;
  startTime: string;
  endTime?: string | undefined;
  description?: string | undefined;
  type?: string | undefined;
  maxParticipants?: number | undefined;
  students?: SeedUser[];
}) => {
  const { coach, branch, students = [], ...fields } = data;
  if (data.maxParticipants !== undefined && students.length > data.maxParticipants) {
    throw new Error(`Seed bug: "${data.title}" has more students than places`);
  }
  const lesson: SeedLesson = {
    _id: new ObjectId(),
    ...fields,
    coachId: coach._id,
    coachName: coach.name,
    branchId: branch._id,
    students: students.map((s) => s._id),
  };
  lessons.push(lesson);
  branch.lessons.push(lesson._id);
  // The coach's own lessons are listed on their account too (used by the admin dashboard)
  coach.lessons.push(lesson._id);
  for (const student of students) student.lessons.push(lesson._id);
  return lesson;
};

/* ---------- Bulk demo data ---------- */

const LESSON_TYPES = ["yoga", "pilates", "spinning", "aerobics", "crossfit"];
const TIME_SLOTS = ["08:00", "10:00", "14:00", "16:00", "18:00", "19:00", "20:00"];

const buildBulkData = () => {
  const mainBranches = [
    { latitude: 31.7683, longitude: 35.2137, name: "ירושלים - מרכז", address: "רחוב יפו 15, ירושלים", phone: "02-1234567" },
    { latitude: 32.0853, longitude: 34.7818, name: "תל אביב - צפון", address: "רחוב דיזנגוף 100, תל אביב", phone: "03-2345678" },
    { latitude: 31.2621, longitude: 34.8018, name: "באר שבע - מרכז", address: "שדרות רגר 1, באר שבע", phone: "08-3456789" },
    { latitude: 32.794, longitude: 34.9896, name: "חיפה - מרכז", address: "רחוב הרצל 50, חיפה", phone: "04-4567890" },
    { latitude: 31.8044, longitude: 34.6553, name: "אשדוד - מרכז", address: "רחוב הרצל 20, אשדוד", phone: "08-5678901" },
    { latitude: 32.0809, longitude: 34.8338, name: "רמת גן - מרכז", address: "רחוב ביאליק 10, רמת גן", phone: "03-6789012" },
    { latitude: 32.3215, longitude: 34.8532, name: "נתניה - מרכז", address: "רחוב הרצל 30, נתניה", phone: "09-7890123" },
    { latitude: 32.1461, longitude: 34.8394, name: "רמת השרון - מרכז", address: "רחוב ויצמן 5, רמת השרון", phone: "03-8901234" },
    { latitude: 31.8928, longitude: 34.8113, name: "רחובות - מרכז", address: "רחוב הרצל 15, רחובות", phone: "08-9012345" },
    { latitude: 32.7922, longitude: 35.5312, name: "טבריה - מרכז", address: "רחוב הגליל 25, טבריה", phone: "04-0123456" },
  ].map(addBranch);

  ["דוד כהן", "שרה לוי", "יוסף ישראלי", "רחל אברהם", "משה דוד"].forEach((name, i) =>
    addUser({
      name,
      email: `admin${i + 1}@gym.com`,
      role: "admin",
      isPaid: true,
      registrationDate: monthsAgo(24),
    })
  );

  const trainers = [
    "אלון כהן", "מיכל לוי", "רונן ישראלי", "נועה דוד", "עמית אברהם",
    "תמר כהן", "אור לוי", "יואב ישראלי", "שירה דוד", "איתי אברהם",
    "מור כהן", "דני לוי", "ליאור ישראלי", "עדי דוד", "גל אברהם",
  ].map((name, i) =>
    addUser({
      name,
      email: `trainer${i + 1}@gym.com`,
      role: "trainer",
      isPaid: true,
      registrationDate: monthsAgo(randomInt(12, 24)),
    })
  );

  const members = [
    "אבי כהן", "בתיה לוי", "גד ישראלי", "דנה דוד", "הדר אברהם",
    "ויקי כהן", "זוהר לוי", "חיים ישראלי", "טל דוד", "יאיר אברהם",
    "כרמי כהן", "ליאת לוי", "מיכאל ישראלי", "נטע דוד", "סתיו אברהם",
    "עומר כהן", "פז לוי", "ציון ישראלי", "קרן דוד", "רן אברהם",
    "שי כהן", "תום לוי", "אורן ישראלי", "ברק דוד", "גיא אברהם",
    "דור כהן", "הילה לוי", "יותם ישראלי", "כרמל דוד", "לירון אברהם",
  ].map((name, i) =>
    addUser({
      name,
      email: `user${i + 1}@gym.com`,
      role: "user",
      isPaid: i % 2 === 0, // user1, user3, ... paid; user2, user4, ... not paid
      registrationDate: monthsAgo(randomInt(6, 24)),
    })
  );

  // 300 lessons, one per day, from 150 days ago to 149 days ahead
  for (let i = 0; i < 300; i++) {
    const coach = pick(trainers);
    const branch = pick(mainBranches);
    const type = pick(LESSON_TYPES);
    const startTime = pick(TIME_SLOTS);

    // ~10% have no participant limit, ~25% of the rest are full
    const unlimited = random() < 0.1;
    const maxParticipants = unlimited ? undefined : randomInt(8, 12);
    const studentsCount = unlimited
      ? randomInt(2, 15)
      : random() < 0.25
        ? maxParticipants!
        : randomInt(2, maxParticipants! - 1);

    addLesson({
      title: `שיעור ${type} ${i + 1} - ${branch.name}`,
      description: `שיעור ${type} עם ${coach.name}`,
      coach,
      branch,
      date: daysFromToday(-150 + i),
      startTime,
      endTime: oneHourAfter(startTime),
      type,
      maxParticipants,
      students: shuffle(members).slice(0, studentsCount),
    });
  }

  return { mainBranches, members };
};

/* ---------- Scenario data: one example of every state ---------- */

type Scenario = { email: string; role: Role; shows: string };
const scenarioAccounts: Scenario[] = [];

const addScenarioUser = (shows: string, data: Parameters<typeof addUser>[0]) => {
  scenarioAccounts.push({ email: data.email, role: data.role, shows });
  return addUser(data);
};

const buildScenarioData = (mainBranches: SeedBranch[], members: SeedUser[]) => {
  const jerusalem = mainBranches[0]!;
  const telAviv = mainBranches[1]!;
  const others = (count: number) => shuffle(members).slice(0, count);

  // Branches
  const noLocationBranch = addBranch({
    name: "אילת - מרכז (ללא מיקום במפה)",
    address: "שדרות התמרים 10, אילת",
    phone: "08-6123456",
  });
  addBranch({
    name: "מודיעין - סניף חדש (ללא שיעורים)",
    address: "רחוב עמק החולה 3, מודיעין",
    phone: "08-9701234",
    latitude: 31.898,
    longitude: 35.0104,
  });

  // Trainers
  const demoTrainer = addScenarioUser(
    "Trainer with every kind of lesson: full, 1 place left, empty, unlimited, minimal details, later today, started today, at a branch without a location",
    { name: "מאמן דוגמה", email: "trainer-demo@gym.com", role: "trainer", isPaid: true, registrationDate: monthsAgo(18), preferredLanguage: "he" }
  );
  const pastTrainer = addScenarioUser("Trainer with only past lessons (no upcoming)", {
    name: "מאמן ותיק", email: "trainer-past@gym.com", role: "trainer", isPaid: true, registrationDate: monthsAgo(30),
  });
  addScenarioUser("Trainer with no lessons at all (empty trainer page)", {
    name: "מאמן חדש", email: "trainer-new@gym.com", role: "trainer", isPaid: true,
  });

  // Users
  addScenarioUser("New user who just signed up: not paid, no lessons (empty lists and chart)", {
    name: "משתמש חדש", email: "user-new@gym.com", role: "user", isPaid: false,
  });
  const pastUser = addScenarioUser("Not paid, has only past lessons (one per month - progress chart)", {
    name: "משתמש לשעבר", email: "user-past@gym.com", role: "user", isPaid: false, registrationDate: monthsAgo(8),
  });
  const upcomingUser = addScenarioUser("Paid, has only upcoming lessons (one of them has 1 place left)", {
    name: "משתמש עתידי", email: "user-upcoming@gym.com", role: "user", isPaid: true, registrationDate: monthsAgo(1),
  });
  const fullUser = addScenarioUser("Registered for a full lesson (can still cancel it), plus a lesson later today", {
    name: "משתמש בשיעור מלא", email: "user-full@gym.com", role: "user", isPaid: true, registrationDate: monthsAgo(3),
  });

  const languageNames: Record<Language, string> = {
    en: "English User", he: "משתמש עברית", ar: "مستخدم عربي", fr: "Utilisateur Français", es: "Usuario Español",
  };
  const languageUsers = LANGUAGES.map((lang) =>
    addScenarioUser(`Interface opens in "${lang}" after login${lang === "he" || lang === "ar" ? " (right-to-left)" : ""}`, {
      name: languageNames[lang], email: `user-${lang}@gym.com`, role: "user", isPaid: true, preferredLanguage: lang, registrationDate: monthsAgo(2),
    })
  );

  // demoTrainer's lessons - every lesson state
  addLesson({
    title: "דוגמה: שיעור מלא", description: "כל המקומות תפוסים - אי אפשר להירשם",
    coach: demoTrainer, branch: jerusalem, date: daysFromToday(3), startTime: "18:00", endTime: "19:00",
    type: "crossfit", maxParticipants: 4, students: [fullUser, ...others(3)],
  });
  addLesson({
    title: "דוגמה: נשאר מקום אחד", description: "4 מתוך 5 מקומות תפוסים",
    coach: demoTrainer, branch: jerusalem, date: daysFromToday(4), startTime: "19:00", endTime: "20:00",
    type: "spinning", maxParticipants: 5, students: [upcomingUser, ...others(3)],
  });
  addLesson({
    title: "דוגמה: שיעור ריק", description: "עוד אף אחד לא נרשם",
    coach: demoTrainer, branch: telAviv, date: daysFromToday(5), startTime: "08:00", endTime: "09:00",
    type: "yoga", maxParticipants: 10, students: [],
  });
  addLesson({
    title: "דוגמה: ללא הגבלת משתתפים", description: "אין מספר מקסימלי של משתתפים",
    coach: demoTrainer, branch: telAviv, date: daysFromToday(6), startTime: "20:00", endTime: "21:00",
    type: "aerobics", students: [upcomingUser, ...languageUsers, ...others(5)],
  });
  addLesson({
    // Only the required fields: no description, end time, type or participant limit
    title: "דוגמה: פרטים מינימליים",
    coach: demoTrainer, branch: jerusalem, date: daysFromToday(7), startTime: "10:00",
    students: others(2),
  });
  addLesson({
    title: "דוגמה: היום, בעוד שעתיים", description: "עוד אפשר להירשם",
    coach: demoTrainer, branch: jerusalem, ...hoursFromNow(2),
    type: "pilates", maxParticipants: 12, students: [fullUser, ...others(5)],
  });
  addLesson({
    title: "דוגמה: התחיל לפני שעתיים", description: "כבר התחיל - מופיע בשיעורים שהסתיימו",
    coach: demoTrainer, branch: jerusalem, ...hoursFromNow(-2),
    type: "pilates", maxParticipants: 12, students: others(8),
  });
  addLesson({
    title: "דוגמה: סניף ללא מיקום במפה", description: "הסניף לא מופיע במפה",
    coach: demoTrainer, branch: noLocationBranch, date: daysFromToday(2), startTime: "17:00", endTime: "18:00",
    type: "yoga", maxParticipants: 8, students: others(3),
  });

  // pastTrainer's lessons - all in the past; pastUser attends one per month
  for (let month = 5; month >= 1; month--) {
    const date = monthsAgo(month);
    addLesson({
      title: `דוגמה: שיעור עבר (לפני ${month} חודשים)`, description: "שיעור שהסתיים",
      coach: pastTrainer, branch: telAviv, date: dayOf(date), startTime: "18:00", endTime: "19:00",
      type: "pilates", maxParticipants: 10, students: [pastUser, ...others(randomInt(3, 8))],
    });
  }
  addLesson({
    title: "דוגמה: שיעור עבר מלא", description: "שיעור שהסתיים עם כל המקומות תפוסים",
    coach: pastTrainer, branch: telAviv, date: daysFromToday(-3), startTime: "18:00", endTime: "19:00",
    type: "crossfit", maxParticipants: 6, students: [pastUser, ...others(5)],
  });
};

/* ---------- Run ---------- */

const seedDatabase = async () => {
  try {
    await connectDB();
    passwordHash = await bcrypt.hash(PASSWORD, 10);

    const { mainBranches, members } = buildBulkData();
    buildScenarioData(mainBranches, members);

    console.log("Clearing existing data...");
    await Promise.all([Branch.deleteMany({}), Lesson.deleteMany({}), User.deleteMany({})]);

    console.log(`Inserting ${branches.length} branches, ${users.length} users and ${lessons.length} lessons...`);
    await Branch.insertMany(branches);
    await User.insertMany(users);
    await Lesson.insertMany(lessons);

    const count = (role: Role) => users.filter((u) => u.role === role).length;
    console.log("✅ Database seeded successfully!");
    console.log(
      `   ${branches.length} branches, ${count("admin")} admins, ${count("trainer")} trainers, ` +
        `${count("user")} users, ${lessons.length} lessons. Password for every account: ${PASSWORD}`
    );
    console.log("\nAccounts for each situation:");
    console.table(scenarioAccounts);
    process.exit(0);
  } catch (error) {
    console.error("❌ Error seeding database:", error);
    process.exit(1);
  }
};

seedDatabase();
