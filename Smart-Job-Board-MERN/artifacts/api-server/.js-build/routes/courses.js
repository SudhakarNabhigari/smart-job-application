import { Router } from "express";
import { CourseModel, EnrollmentModel, nextId } from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth.js";
import { EnrollCourseParams, EnrollCourseBody } from "@workspace/api-zod";
const router = Router();
router.get("/courses", async (_req, res) => {
    const courses = await CourseModel.find().sort({ id: 1 }).lean();
    res.json(courses);
});
router.get("/courses/enrolled", requireAuth, async (req, res) => {
    const userId = req.session.userId;
    const enrolled = await EnrollmentModel.find({ userId }).select({ courseId: 1, _id: 0 }).lean();
    res.json(enrolled.map(e => e.courseId));
});
router.post("/courses/:courseId/enroll", requireAuth, async (req, res) => {
    const params = EnrollCourseParams.safeParse(req.params);
    if (!params.success) {
        res.status(400).json({ error: params.error.message });
        return;
    }
    const body = EnrollCourseBody.safeParse(req.body);
    if (!body.success) {
        res.status(400).json({ error: body.error.message });
        return;
    }
    const userId = req.session.userId;
    const courseId = params.data.courseId;
    const { name, email, phone } = body.data;
    try {
        await EnrollmentModel.create({
            id: await nextId("enrollments"),
            userId,
            courseId,
            enrollName: name,
            enrollEmail: email,
            enrollPhone: phone,
        });
    }
    catch {
        res.status(400).json({ error: "Already enrolled in this course" });
        return;
    }
    res.json({ message: "Enrolled successfully" });
});
export default router;
