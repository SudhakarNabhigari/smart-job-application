import { Router } from "express";
import { nextId, ProfileModel, UserModel } from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth.js";
import { UpdateProfileBody } from "@workspace/api-zod";
const router = Router();
router.get("/profile", requireAuth, async (req, res) => {
    const userId = req.session.userId;
    let profile = await ProfileModel.findOne({ userId }).lean();
    if (!profile) {
        profile = (await ProfileModel.create({ id: await nextId("profiles"), userId, skills: [] })).toObject();
    }
    const user = await UserModel.findOne({ id: userId }).lean();
    const profileImage = profile.profileImage ?? user?.profileImage ?? null;
    res.json({
        id: profile.id,
        userId: profile.userId,
        mobile: profile.mobile,
        address: profile.address,
        linkedinUrl: profile.linkedinUrl,
        githubUrl: profile.githubUrl,
        profileImage,
        skills: profile.skills ?? [],
    });
});
router.put("/profile", requireAuth, async (req, res) => {
    const userId = req.session.userId;
    const parsed = UpdateProfileBody.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.message });
        return;
    }
    const { mobile, address, linkedinUrl, githubUrl, profileImage, skills } = parsed.data;
    const updateData = {};
    if (mobile !== undefined)
        updateData["mobile"] = mobile;
    if (address !== undefined)
        updateData["address"] = address;
    if (linkedinUrl !== undefined)
        updateData["linkedinUrl"] = linkedinUrl;
    if (githubUrl !== undefined)
        updateData["githubUrl"] = githubUrl;
    if (profileImage !== undefined)
        updateData["profileImage"] = profileImage;
    if (skills !== undefined)
        updateData["skills"] = skills;
    let profile = await ProfileModel.findOne({ userId }).lean();
    if (!profile) {
        profile = (await ProfileModel.create({ id: await nextId("profiles"), userId, skills: [], ...updateData })).toObject();
    }
    else {
        profile = await ProfileModel.findOneAndUpdate({ userId }, updateData, { new: true }).lean();
    }
    if (!profile) {
        res.status(404).json({ error: "Profile not found" });
        return;
    }
    res.json({
        id: profile.id,
        userId: profile.userId,
        mobile: profile.mobile,
        address: profile.address,
        linkedinUrl: profile.linkedinUrl,
        githubUrl: profile.githubUrl,
        profileImage: profile.profileImage,
        skills: profile.skills ?? [],
    });
});
export default router;
