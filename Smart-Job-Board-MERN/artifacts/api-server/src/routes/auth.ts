import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { nextId, ProfileModel, UserModel } from "@workspace/db";
import { RegisterBody, LoginBody } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";

declare module "express-session" {
  interface SessionData {
    userId: number;
  }
}

const router: IRouter = Router();

router.post("/auth/register", async (req, res): Promise<void> => {
  const parsed = RegisterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { name, email, password } = parsed.data;

  const normalizedEmail = email.toLowerCase().trim();
  const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    res.status(409).json({ error: "Email already registered" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await UserModel.create({
    id: await nextId("users"),
    name,
    email: normalizedEmail,
    passwordHash,
    profileImage: null,
  });

  await ProfileModel.create({ id: await nextId("profiles"), userId: user.id, skills: [] });

  res.status(201).json({
    user: { id: user.id, name: user.name, email: user.email, profileImage: user.profileImage },
    message: "Registered successfully",
  });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { email, password } = parsed.data;

  const user = await UserModel.findOne({ email: email.toLowerCase().trim() }).lean();
  if (!user) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  req.session.userId = user.id;

  res.json({
    user: { id: user.id, name: user.name, email: user.email, profileImage: user.profileImage },
    message: "Logged in successfully",
  });
});

router.post("/auth/logout", (req, res): void => {
  req.session.destroy(() => {
    res.json({ message: "Logged out successfully" });
  });
});

router.get("/auth/me", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const user = await UserModel.findOne({ id: userId }).lean();
  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }

  const profile = await ProfileModel.findOne({ userId }).lean();
  const profileImage = profile?.profileImage ?? user.profileImage ?? null;

  res.json({ id: user.id, name: user.name, email: user.email, profileImage });
});

export default router;
