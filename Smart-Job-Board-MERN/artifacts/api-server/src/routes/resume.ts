import { Router, type IRouter } from "express";
import { AnalyzeResumeBody } from "@workspace/api-zod";

const router: IRouter = Router();

const ALL_SKILLS = [
  "JavaScript", "TypeScript", "React", "Node.js", "Express", "Python", "Django",
  "Flask", "Java", "Spring Boot", "SQL", "PostgreSQL", "MongoDB", "Redis",
  "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Git", "REST API", "GraphQL",
  "HTML", "CSS", "Tailwind CSS", "Vue.js", "Angular", "PHP", "Laravel",
  "Ruby", "Rails", "Go", "Rust", "Swift", "Kotlin", "Flutter", "React Native",
  "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "Data Analysis",
  "Pandas", "NumPy", "Scikit-learn", "Linux", "Agile", "Scrum", "CI/CD",
  "Jenkins", "GitHub Actions", "Figma", "UI/UX", "Testing", "Jest", "Pytest",
  "Selenium", "DevOps", "Terraform", "C++", "C#", ".NET", "Unity"
];

router.post("/resume/analyze", async (req, res): Promise<void> => {
  const parsed = AnalyzeResumeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { resumeText } = parsed.data;
  const text = resumeText.toLowerCase();

  const detectedSkills = ALL_SKILLS.filter(skill =>
    text.includes(skill.toLowerCase())
  );

  const missingSkills = ALL_SKILLS.filter(skill =>
    !detectedSkills.includes(skill)
  ).slice(0, 15);

  const score = Math.min(100, Math.round((detectedSkills.length / 20) * 100));

  res.json({ detectedSkills, missingSkills, score });
});

export default router;
