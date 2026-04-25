import mongoose, { type Model, Schema, model, models } from "mongoose";

const mongoUri = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/smart-job-board";

export type UserRecord = {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  profileImage: string | null;
  createdAt: Date;
};

export type ProfileRecord = {
  id: number;
  userId: number;
  mobile: string | null;
  address: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  profileImage: string | null;
  skills: string[];
};

export type JobRecord = {
  id: number;
  title: string;
  company: string;
  location: string;
  salary: string;
  type: string;
  skills: string[];
  description: string;
  postedAt: Date;
};

export type ApplicationRecord = {
  id: number;
  userId: number;
  jobId: number;
  appliedAt: Date;
};

export type CourseRecord = {
  id: number;
  title: string;
  provider: string;
  description: string;
  skill: string;
  duration: string;
  level: string;
  url: string;
};

export type EnrollmentRecord = {
  id: number;
  userId: number;
  courseId: number;
  enrollName: string;
  enrollEmail: string;
  enrollPhone: string;
  enrolledAt: Date;
};

const counterSchema = new Schema(
  {
    _id: { type: String, required: true },
    sequence: { type: Number, required: true, default: 0 },
  },
  { versionKey: false },
);

const userSchema = new Schema<UserRecord>(
  {
    id: { type: Number, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    profileImage: { type: String, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

const profileSchema = new Schema<ProfileRecord>(
  {
    id: { type: Number, required: true, unique: true, index: true },
    userId: { type: Number, required: true, unique: true, index: true },
    mobile: { type: String, default: null },
    address: { type: String, default: null },
    linkedinUrl: { type: String, default: null },
    githubUrl: { type: String, default: null },
    profileImage: { type: String, default: null },
    skills: { type: [String], default: [] },
  },
  { versionKey: false },
);

const jobSchema = new Schema<JobRecord>(
  {
    id: { type: Number, required: true, unique: true, index: true },
    title: { type: String, required: true },
    company: { type: String, required: true },
    location: { type: String, required: true },
    salary: { type: String, required: true },
    type: { type: String, required: true },
    skills: { type: [String], default: [] },
    description: { type: String, required: true },
    postedAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

const applicationSchema = new Schema<ApplicationRecord>(
  {
    id: { type: Number, required: true, unique: true, index: true },
    userId: { type: Number, required: true, index: true },
    jobId: { type: Number, required: true, index: true },
    appliedAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

applicationSchema.index({ userId: 1, jobId: 1 }, { unique: true });

const courseSchema = new Schema<CourseRecord>(
  {
    id: { type: Number, required: true, unique: true, index: true },
    title: { type: String, required: true },
    provider: { type: String, required: true },
    description: { type: String, required: true },
    skill: { type: String, required: true },
    duration: { type: String, required: true },
    level: { type: String, required: true },
    url: { type: String, required: true },
  },
  { versionKey: false },
);

const enrollmentSchema = new Schema<EnrollmentRecord>(
  {
    id: { type: Number, required: true, unique: true, index: true },
    userId: { type: Number, required: true, index: true },
    courseId: { type: Number, required: true, index: true },
    enrollName: { type: String, required: true },
    enrollEmail: { type: String, required: true },
    enrollPhone: { type: String, required: true },
    enrolledAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

enrollmentSchema.index({ userId: 1, courseId: 1 }, { unique: true });

type CounterRecord = { _id: string; sequence: number };

export const CounterModel: Model<CounterRecord> =
  (models.Counter as Model<CounterRecord> | undefined) ?? model<CounterRecord>("Counter", counterSchema);
export const UserModel: Model<UserRecord> =
  (models.User as Model<UserRecord> | undefined) ?? model<UserRecord>("User", userSchema);
export const ProfileModel: Model<ProfileRecord> =
  (models.Profile as Model<ProfileRecord> | undefined) ?? model<ProfileRecord>("Profile", profileSchema);
export const JobModel: Model<JobRecord> =
  (models.Job as Model<JobRecord> | undefined) ?? model<JobRecord>("Job", jobSchema);
export const ApplicationModel: Model<ApplicationRecord> =
  (models.Application as Model<ApplicationRecord> | undefined) ?? model<ApplicationRecord>("Application", applicationSchema);
export const CourseModel: Model<CourseRecord> =
  (models.Course as Model<CourseRecord> | undefined) ?? model<CourseRecord>("Course", courseSchema);
export const EnrollmentModel: Model<EnrollmentRecord> =
  (models.Enrollment as Model<EnrollmentRecord> | undefined) ?? model<EnrollmentRecord>("Enrollment", enrollmentSchema);

export async function connectDatabase(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  return mongoose.connect(mongoUri);
}

export async function nextId(name: string): Promise<number> {
  const counter = await CounterModel.findByIdAndUpdate(
    name,
    { $inc: { sequence: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean<{ sequence: number }>();

  if (!counter) {
    throw new Error(`Unable to allocate id for ${name}`);
  }

  return counter.sequence;
}

export async function seedDatabase(): Promise<void> {
  const [jobsCount, coursesCount] = await Promise.all([
    JobModel.countDocuments(),
    CourseModel.countDocuments(),
  ]);

  if (jobsCount === 0) {
    await JobModel.insertMany(seedJobs);
    await CounterModel.findByIdAndUpdate("jobs", { sequence: seedJobs.length }, { upsert: true });
  }

  if (coursesCount === 0) {
    await CourseModel.insertMany(seedCourses);
    await CounterModel.findByIdAndUpdate("courses", { sequence: seedCourses.length }, { upsert: true });
  }
}

const seedJobs: JobRecord[] = [
  { id: 1, title: "MERN Stack Developer", company: "NexaWorks", location: "Bengaluru", salary: "8-14 LPA", type: "Full-time", skills: ["MongoDB", "Express", "React", "Node.js"], description: "Build job marketplace features, dashboards, and REST APIs for a fast-growing hiring platform.", postedAt: new Date("2026-04-01") },
  { id: 2, title: "Frontend React Developer", company: "PixelCraft Labs", location: "Remote", salary: "6-11 LPA", type: "Full-time", skills: ["React", "Tailwind CSS", "TypeScript"], description: "Create responsive candidate and recruiter experiences with reusable React components.", postedAt: new Date("2026-04-02") },
  { id: 3, title: "Node.js Backend Developer", company: "CloudRoute", location: "Hyderabad", salary: "9-15 LPA", type: "Full-time", skills: ["Node.js", "Express", "MongoDB", "REST API"], description: "Design secure backend services, authentication flows, and MongoDB data models.", postedAt: new Date("2026-04-03") },
  { id: 4, title: "Full Stack Engineer", company: "HirePulse", location: "Pune", salary: "10-18 LPA", type: "Full-time", skills: ["React", "Node.js", "MongoDB", "Docker"], description: "Own end-to-end features from database design through polished user interfaces.", postedAt: new Date("2026-04-04") },
  { id: 5, title: "Junior Web Developer", company: "SkillBridge", location: "Chennai", salary: "3-6 LPA", type: "Entry-level", skills: ["HTML", "CSS", "JavaScript", "React"], description: "Support frontend delivery for career pages, application forms, and learning modules.", postedAt: new Date("2026-04-05") },
  { id: 6, title: "API Integration Engineer", company: "ConnectGrid", location: "Mumbai", salary: "7-12 LPA", type: "Full-time", skills: ["REST API", "Node.js", "Express"], description: "Integrate third-party APIs and improve API reliability for production systems.", postedAt: new Date("2026-04-06") },
  { id: 7, title: "DevOps Associate", company: "DeployMate", location: "Noida", salary: "5-9 LPA", type: "Full-time", skills: ["Docker", "GitHub Actions", "Linux"], description: "Maintain deployment pipelines, environment configuration, and release automation.", postedAt: new Date("2026-04-07") },
  { id: 8, title: "UI Engineer", company: "BrightDesk", location: "Delhi", salary: "6-10 LPA", type: "Full-time", skills: ["React", "CSS", "Figma", "UI/UX"], description: "Turn product designs into accessible and consistent interface components.", postedAt: new Date("2026-04-08") },
  { id: 9, title: "MongoDB Developer", company: "DataNest", location: "Remote", salary: "8-13 LPA", type: "Contract", skills: ["MongoDB", "Node.js", "Data Modeling"], description: "Optimize document schemas, indexes, and queries for application workloads.", postedAt: new Date("2026-04-09") },
  { id: 10, title: "React Native Developer", company: "MobilityX", location: "Bengaluru", salary: "9-16 LPA", type: "Full-time", skills: ["React Native", "JavaScript", "REST API"], description: "Build mobile job search experiences backed by existing REST services.", postedAt: new Date("2026-04-10") },
  { id: 11, title: "QA Automation Engineer", company: "TestForge", location: "Kochi", salary: "5-9 LPA", type: "Full-time", skills: ["Testing", "Jest", "Selenium"], description: "Write automation coverage for login, applications, enrollments, and profile workflows.", postedAt: new Date("2026-04-11") },
  { id: 12, title: "Cloud Application Developer", company: "SkyApps", location: "Gurugram", salary: "11-20 LPA", type: "Full-time", skills: ["AWS", "Node.js", "Docker"], description: "Build and deploy scalable Node applications on cloud infrastructure.", postedAt: new Date("2026-04-12") },
  { id: 13, title: "Data Analyst", company: "InsightIQ", location: "Ahmedabad", salary: "5-8 LPA", type: "Full-time", skills: ["Python", "Data Analysis", "Pandas", "SQL"], description: "Analyze hiring trends, candidate activity, and course engagement metrics.", postedAt: new Date("2026-04-13") },
  { id: 14, title: "Product Designer", company: "FlowStudio", location: "Remote", salary: "7-12 LPA", type: "Contract", skills: ["Figma", "UI/UX", "Research"], description: "Design clear candidate journeys and recruiter management screens.", postedAt: new Date("2026-04-14") },
  { id: 15, title: "Java Backend Developer", company: "EnterpriseStack", location: "Kolkata", salary: "8-14 LPA", type: "Full-time", skills: ["Java", "Spring Boot", "REST API"], description: "Build enterprise services and integrate them with web application frontends.", postedAt: new Date("2026-04-15") },
  { id: 16, title: "Python Developer", company: "AlgoWorks", location: "Indore", salary: "6-10 LPA", type: "Full-time", skills: ["Python", "Flask", "REST API"], description: "Develop backend utilities and data-driven features for web platforms.", postedAt: new Date("2026-04-16") },
  { id: 17, title: "Security Engineer", company: "SecureBase", location: "Pune", salary: "12-22 LPA", type: "Full-time", skills: ["Node.js", "Linux", "Testing"], description: "Harden authentication, sessions, API validation, and deployment security.", postedAt: new Date("2026-04-17") },
  { id: 18, title: "Technical Support Engineer", company: "HelpLine Tech", location: "Jaipur", salary: "3-6 LPA", type: "Full-time", skills: ["Linux", "SQL", "Communication"], description: "Support customers, debug application issues, and document resolutions.", postedAt: new Date("2026-04-18") },
  { id: 19, title: "Machine Learning Intern", company: "ModelWorks", location: "Remote", salary: "20k-35k/month", type: "Internship", skills: ["Machine Learning", "Python", "Scikit-learn"], description: "Assist with resume skill extraction, scoring experiments, and evaluation datasets.", postedAt: new Date("2026-04-19") },
  { id: 20, title: "Software Engineer Intern", company: "LaunchPad", location: "Hyderabad", salary: "15k-30k/month", type: "Internship", skills: ["JavaScript", "React", "Git"], description: "Ship small product improvements with guidance from senior engineers.", postedAt: new Date("2026-04-20") },
];

const seedCourses: CourseRecord[] = [
  { id: 1, title: "Complete MERN Stack Bootcamp", provider: "Code Academy Pro", description: "Build full-stack apps with MongoDB, Express, React, and Node.js.", skill: "MERN", duration: "8 weeks", level: "Beginner", url: "https://example.com/mern-bootcamp" },
  { id: 2, title: "React Frontend Mastery", provider: "Frontend School", description: "Learn components, routing, forms, and production frontend patterns.", skill: "React", duration: "6 weeks", level: "Intermediate", url: "https://example.com/react-mastery" },
  { id: 3, title: "Node.js API Development", provider: "Backend Lab", description: "Create secure Express APIs with validation, sessions, and error handling.", skill: "Node.js", duration: "5 weeks", level: "Intermediate", url: "https://example.com/node-api" },
  { id: 4, title: "MongoDB Data Modeling", provider: "Data Academy", description: "Design schemas, indexes, and relationships for document databases.", skill: "MongoDB", duration: "4 weeks", level: "Intermediate", url: "https://example.com/mongodb-modeling" },
  { id: 5, title: "JavaScript Essentials", provider: "Open Web School", description: "Strengthen core JavaScript for frontend and backend development.", skill: "JavaScript", duration: "4 weeks", level: "Beginner", url: "https://example.com/js-essentials" },
  { id: 6, title: "Tailwind CSS for Apps", provider: "Design Code", description: "Create practical responsive layouts and polished UI systems.", skill: "Tailwind CSS", duration: "3 weeks", level: "Beginner", url: "https://example.com/tailwind-apps" },
  { id: 7, title: "Docker for Developers", provider: "Cloud Ready", description: "Containerize Node and React applications for local and cloud use.", skill: "Docker", duration: "3 weeks", level: "Intermediate", url: "https://example.com/docker-devs" },
  { id: 8, title: "REST API Testing", provider: "QA Studio", description: "Test endpoints, auth flows, and integrations with automated checks.", skill: "Testing", duration: "4 weeks", level: "Intermediate", url: "https://example.com/api-testing" },
  { id: 9, title: "Git and GitHub Workflow", provider: "Dev Tools Hub", description: "Use branching, pull requests, reviews, and release workflows.", skill: "Git", duration: "2 weeks", level: "Beginner", url: "https://example.com/git-workflow" },
  { id: 10, title: "Cloud Deployment Basics", provider: "Launch Cloud", description: "Deploy Node applications with environment variables and monitoring.", skill: "AWS", duration: "5 weeks", level: "Intermediate", url: "https://example.com/cloud-basics" },
  { id: 11, title: "Python for Data Analysis", provider: "Insight Academy", description: "Analyze datasets with Python, Pandas, and visualization basics.", skill: "Python", duration: "6 weeks", level: "Beginner", url: "https://example.com/python-data" },
  { id: 12, title: "UI/UX Foundations", provider: "Product Design Lab", description: "Design usable forms, dashboards, and flows for web products.", skill: "UI/UX", duration: "5 weeks", level: "Beginner", url: "https://example.com/uiux-foundations" },
  { id: 13, title: "CI/CD with GitHub Actions", provider: "Automation Guild", description: "Automate builds, tests, and deployments for JavaScript apps.", skill: "CI/CD", duration: "3 weeks", level: "Intermediate", url: "https://example.com/github-actions" },
  { id: 14, title: "Advanced Express Security", provider: "Secure Code School", description: "Protect sessions, inputs, cookies, and API routes.", skill: "Express", duration: "4 weeks", level: "Advanced", url: "https://example.com/express-security" },
  { id: 15, title: "Resume and Interview Prep", provider: "Career Sprint", description: "Improve resume keywords, project stories, and interview confidence.", skill: "Career", duration: "2 weeks", level: "Beginner", url: "https://example.com/interview-prep" },
];
