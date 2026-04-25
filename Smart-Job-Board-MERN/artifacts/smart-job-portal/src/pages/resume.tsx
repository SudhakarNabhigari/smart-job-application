import { useState, useRef, useMemo } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { useAnalyzeResume, useGetJobs, getGetJobsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  FileText, CheckCircle, AlertCircle, Upload, FileUp, ClipboardList,
  X, Star, Search, Briefcase, MapPin, ChevronDown
} from "lucide-react";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).href;

interface AnalyzeResult {
  score: number;
  detectedSkills: string[];
  missingSkills: string[];
}

interface DreamJob {
  id: number;
  title: string;
  company: string;
  skills: string[];
}

function loadStored() {
  try {
    const text = localStorage.getItem("resumeText") ?? "";
    const raw = localStorage.getItem("resumeResult");
    const result = raw ? (JSON.parse(raw) as AnalyzeResult) : null;
    const djRaw = localStorage.getItem("resumeDreamJob");
    const dreamJob = djRaw ? (JSON.parse(djRaw) as DreamJob) : null;
    return { text, result, dreamJob };
  } catch {
    return { text: "", result: null, dreamJob: null };
  }
}

export default function Resume() {
  const stored = useState(() => loadStored())[0];

  const [mode, setMode] = useState<"paste" | "upload">("paste");
  const [resumeText, setResumeTextState] = useState(stored.text);
  const [lastResult, setLastResult] = useState<AnalyzeResult | null>(stored.result);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dreamJob, setDreamJobState] = useState<DreamJob | null>(stored.dreamJob);
  const [jobSearch, setJobSearch] = useState("");
  const [jobDropdownOpen, setJobDropdownOpen] = useState(false);

  const { data: allJobs } = useGetJobs({ query: { queryKey: getGetJobsQueryKey() } });

  const analyzeMutation = useAnalyzeResume();

  const setResumeText = (text: string) => {
    setResumeTextState(text);
    localStorage.setItem("resumeText", text);
  };

  const setDreamJob = (job: DreamJob | null) => {
    setDreamJobState(job);
    if (job) {
      localStorage.setItem("resumeDreamJob", JSON.stringify(job));
    } else {
      localStorage.removeItem("resumeDreamJob");
    }
  };

  const filteredJobs = useMemo(() => {
    if (!allJobs) return [];
    const q = jobSearch.toLowerCase().trim();
    if (!q) return allJobs.slice(0, 8);
    return allJobs
      .filter((j) => j.title.toLowerCase().includes(q) || j.company.toLowerCase().includes(q))
      .slice(0, 8);
  }, [allJobs, jobSearch]);

  const extractTextFromPdf = async (file: File) => {
    setExtracting(true);
    setExtractError(null);
    setResumeText("");
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const pages: string[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item: unknown) => (item as { str: string }).str)
          .join(" ");
        pages.push(pageText);
      }
      setResumeText(pages.join("\n\n"));
    } catch {
      setExtractError("Failed to read PDF. Please try a different file or paste your resume text instead.");
    } finally {
      setExtracting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf") { setExtractError("Please upload a PDF file."); return; }
    setPdfFile(file);
    extractTextFromPdf(file);
  };

  const handleClearPdf = () => {
    setPdfFile(null);
    setResumeText("");
    setExtractError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAnalyze = () => {
    if (!resumeText.trim()) return;
    analyzeMutation.mutate({ data: { resumeText } }, {
      onSuccess: (data) => {
        const result: AnalyzeResult = {
          score: data.score,
          detectedSkills: data.detectedSkills,
          missingSkills: data.missingSkills,
        };
        setLastResult(result);
        localStorage.setItem("resumeResult", JSON.stringify(result));

        // If dream job selected, use dream job gap as the course filter
        if (dreamJob) {
          const gap = dreamJob.skills.filter(
            (s) => !data.detectedSkills.some(
              (d) => d.toLowerCase() === s.toLowerCase()
            )
          );
          localStorage.setItem("resumeMissingSkills", JSON.stringify(gap));
        } else {
          localStorage.setItem("resumeMissingSkills", JSON.stringify(data.missingSkills));
        }
      }
    });
  };

  const result = lastResult;

  // Dream job gap: skills required by dream job that aren't in detectedSkills
  const dreamJobGap = useMemo(() => {
    if (!dreamJob || !result) return [];
    return dreamJob.skills.filter(
      (s) => !result.detectedSkills.some((d) => d.toLowerCase() === s.toLowerCase())
    );
  }, [dreamJob, result]);

  const dreamJobMatch = useMemo(() => {
    if (!dreamJob || !result) return 0;
    const matched = dreamJob.skills.filter(
      (s) => result.detectedSkills.some((d) => d.toLowerCase() === s.toLowerCase())
    ).length;
    return Math.round((matched / dreamJob.skills.length) * 100);
  }, [dreamJob, result]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Resume Analyzer</h1>
        <p className="text-slate-500 mt-1">Upload your resume and pick your dream job to see exactly what skills you need</p>
      </div>

      {/* Dream Job Selector */}
      <Card className="shadow-sm border-blue-100">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Star className="h-5 w-5 text-yellow-500 fill-yellow-400" />
            Dream Job
            <span className="text-xs font-normal text-slate-400 ml-1">(optional)</span>
          </CardTitle>
          <CardDescription>
            Select a job to see exactly which skills you're missing for it
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {dreamJob ? (
            <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
              <div className="h-10 w-10 bg-blue-600 rounded-lg flex items-center justify-center shrink-0">
                <Briefcase className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-800 text-sm">{dreamJob.title}</p>
                <p className="text-xs text-blue-700 font-medium">{dreamJob.company}</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {dreamJob.skills.map((s) => (
                    <Badge key={s} className="text-xs bg-white text-blue-700 border-blue-200">{s}</Badge>
                  ))}
                </div>
              </div>
              <button
                onClick={() => { setDreamJob(null); setJobSearch(""); }}
                className="text-slate-400 hover:text-red-500 transition-colors shrink-0 mt-0.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="relative">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search jobs by title or company..."
                  value={jobSearch}
                  onChange={(e) => { setJobSearch(e.target.value); setJobDropdownOpen(true); }}
                  onFocus={() => setJobDropdownOpen(true)}
                  className="pl-9 pr-9 border-slate-200"
                  data-testid="input-dream-job-search"
                />
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              </div>

              {jobDropdownOpen && filteredJobs.length > 0 && (
                <div className="absolute z-20 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-72 overflow-y-auto">
                  {filteredJobs.map((job) => (
                    <button
                      key={job.id}
                      onClick={() => {
                        setDreamJob({ id: job.id, title: job.title, company: job.company, skills: job.skills });
                        setJobSearch("");
                        setJobDropdownOpen(false);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-blue-50 transition-colors border-b border-slate-100 last:border-0"
                      data-testid={`option-dream-job-${job.id}`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="h-8 w-8 bg-blue-50 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                          <Briefcase className="h-4 w-4 text-blue-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-800 text-sm truncate">{job.title}</p>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="h-3 w-3" />{job.company} · {job.location}
                          </p>
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {job.skills.slice(0, 4).map((s) => (
                              <span key={s} className="text-xs bg-slate-100 text-slate-600 rounded px-1.5 py-0.5">{s}</span>
                            ))}
                            {job.skills.length > 4 && (
                              <span className="text-xs text-slate-400">+{job.skills.length - 4} more</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Resume Input */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600" />
            Your Resume
          </CardTitle>
          <CardDescription>Upload a PDF or paste your resume text to analyze your skills.</CardDescription>
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => { setMode("upload"); setResumeText(""); setPdfFile(null); setExtractError(null); analyzeMutation.reset(); }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all border ${mode === "upload" ? "bg-blue-600 text-white border-blue-600 shadow-sm" : "bg-white text-slate-600 border-slate-200 hover:bg-blue-50 hover:border-blue-200"}`}
            >
              <FileUp className="h-4 w-4" />Upload PDF
            </button>
            <button
              onClick={() => { setMode("paste"); setResumeText(""); setPdfFile(null); setExtractError(null); analyzeMutation.reset(); }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all border ${mode === "paste" ? "bg-blue-600 text-white border-blue-600 shadow-sm" : "bg-white text-slate-600 border-slate-200 hover:bg-blue-50 hover:border-blue-200"}`}
            >
              <ClipboardList className="h-4 w-4" />Paste Text
            </button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {mode === "upload" ? (
            <>
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${pdfFile ? "border-blue-400 bg-blue-50" : "border-slate-200 hover:border-blue-300 hover:bg-blue-50/50"}`}
              >
                <input ref={fileInputRef} type="file" accept="application/pdf" className="hidden" onChange={handleFileChange} data-testid="input-pdf-upload" />
                {pdfFile ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center">
                      <FileText className="h-7 w-7 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">{pdfFile.name}</p>
                      <p className="text-sm text-slate-500 mt-0.5">{(pdfFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                    {extracting && <p className="text-sm text-blue-600 font-medium animate-pulse">Extracting text from PDF...</p>}
                    {!extracting && resumeText && (
                      <Badge className="bg-green-50 text-green-700 border-green-200">
                        <CheckCircle className="h-3 w-3 mr-1" />Text extracted successfully
                      </Badge>
                    )}
                    <button onClick={(e) => { e.stopPropagation(); handleClearPdf(); }} className="flex items-center gap-1 text-sm text-red-500 hover:text-red-700 mt-1">
                      <X className="h-4 w-4" /> Remove file
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-14 h-14 bg-slate-100 rounded-full flex items-center justify-center">
                      <Upload className="h-7 w-7 text-slate-400" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">Click to upload your resume PDF</p>
                      <p className="text-sm text-slate-400 mt-1">PDF files only · Max 10 MB</p>
                    </div>
                  </div>
                )}
              </div>
              {extractError && (
                <div className="flex items-start gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />{extractError}
                </div>
              )}
              {resumeText && !extracting && (
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1.5">Extracted text preview</p>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 max-h-36 overflow-y-auto text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                    {resumeText.slice(0, 800)}{resumeText.length > 800 ? "..." : ""}
                  </div>
                </div>
              )}
            </>
          ) : (
            <Textarea
              placeholder={`Paste your resume content here...\n\nExample:\nJohn Doe\nSoftware Engineer\n\nSkills: JavaScript, React, Node.js, PostgreSQL, Docker, Git\n\nExperience:\n- 3 years building web applications with React and TypeScript...`}
              className="min-h-48 resize-none text-sm border-slate-200 focus:border-blue-300"
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              data-testid="textarea-resume"
            />
          )}

          <Button
            onClick={handleAnalyze}
            disabled={!resumeText.trim() || analyzeMutation.isPending || extracting}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            data-testid="button-analyze"
          >
            <Upload className="h-4 w-4 mr-2" />
            {analyzeMutation.isPending ? "Analyzing..." : extracting ? "Reading PDF..." : dreamJob ? `Analyze Against "${dreamJob.title}"` : "Analyze Resume"}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      {result && (
        <div className="space-y-4 animate-in fade-in duration-300">

          {/* Dream Job Match Card */}
          {dreamJob && (
            <Card className="shadow-sm border-yellow-200 bg-gradient-to-br from-yellow-50 to-orange-50">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 mb-3">
                  <Star className="h-5 w-5 text-yellow-500 fill-yellow-400" />
                  <span className="font-semibold text-slate-800">Dream Job Match</span>
                  <span className="text-sm text-slate-500">· {dreamJob.title} at {dreamJob.company}</span>
                </div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-slate-600">{result.detectedSkills.filter(d => dreamJob.skills.some(s => s.toLowerCase() === d.toLowerCase())).length} of {dreamJob.skills.length} required skills matched</span>
                  <span className={`text-2xl font-bold ${dreamJobMatch >= 70 ? "text-green-700" : dreamJobMatch >= 40 ? "text-yellow-700" : "text-red-600"}`}>{dreamJobMatch}%</span>
                </div>
                <Progress value={dreamJobMatch} className="h-3" />
                <p className="text-xs text-slate-500 mt-2">
                  {dreamJobMatch >= 80 ? "Excellent match! You're highly qualified for this role." : dreamJobMatch >= 50 ? "Good match. Learn the missing skills below to strengthen your application." : "Several key skills are missing. Focus on the skills listed below."}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Dream Job Missing Skills */}
          {dreamJob && dreamJobGap.length > 0 && (
            <Card className="shadow-sm border-red-100">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertCircle className="h-5 w-5 text-red-500" />
                  Skills Missing for {dreamJob.title}
                  <Badge className="bg-red-50 text-red-700 border-red-100 ml-1">{dreamJobGap.length}</Badge>
                </CardTitle>
                <CardDescription>These are required by this job but not found in your resume</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {dreamJobGap.map((skill) => (
                    <Badge key={skill} variant="outline" className="bg-red-50 text-red-700 border-red-200">
                      <X className="h-3 w-3 mr-1" />{skill}
                    </Badge>
                  ))}
                </div>
                <p className="text-sm text-slate-500 mt-4">
                  Go to <span className="text-blue-600 font-medium">Skill Courses</span> — it's already filtered to show courses for these missing skills.
                </p>
              </CardContent>
            </Card>
          )}

          {dreamJob && dreamJobGap.length === 0 && (
            <Card className="shadow-sm border-green-100 bg-green-50">
              <CardContent className="pt-6 text-center">
                <CheckCircle className="h-10 w-10 text-green-600 mx-auto mb-2" />
                <p className="font-semibold text-green-800">You have all the skills for {dreamJob.title}!</p>
                <p className="text-sm text-green-700 mt-1">Your resume covers every required skill for this role.</p>
              </CardContent>
            </Card>
          )}

          {/* Score */}
          <Card className="shadow-sm border-blue-100">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm font-medium text-slate-500">Overall Resume Score</p>
                  <p className="text-3xl font-bold text-slate-900 mt-1" data-testid="text-resume-score">{result.score}%</p>
                </div>
                <div className={`h-16 w-16 rounded-full flex items-center justify-center ${result.score >= 70 ? "bg-green-100" : result.score >= 40 ? "bg-yellow-100" : "bg-red-100"}`}>
                  <span className={`text-xl font-bold ${result.score >= 70 ? "text-green-700" : result.score >= 40 ? "text-yellow-700" : "text-red-700"}`}>
                    {result.score >= 70 ? "A" : result.score >= 40 ? "B" : "C"}
                  </span>
                </div>
              </div>
              <Progress value={result.score} className="h-3" />
              <p className="text-xs text-slate-400 mt-2">
                {result.score >= 70 ? "Strong resume! You have a solid skill set." : result.score >= 40 ? "Good start. Consider adding more in-demand skills." : "Room for improvement. Check the missing skills below."}
              </p>
            </CardContent>
          </Card>

          {/* Detected Skills */}
          <Card className="shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle className="h-5 w-5 text-green-600" />
                Detected Skills
                <Badge className="bg-green-50 text-green-700 border-green-100 ml-1">{result.detectedSkills.length}</Badge>
              </CardTitle>
              <CardDescription>Skills found in your resume</CardDescription>
            </CardHeader>
            <CardContent>
              {result.detectedSkills.length === 0 ? (
                <p className="text-sm text-slate-400 italic">No recognized skills found.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {result.detectedSkills.map((skill) => {
                    const isInDreamJob = dreamJob?.skills.some(s => s.toLowerCase() === skill.toLowerCase());
                    return (
                      <Badge
                        key={skill}
                        className={isInDreamJob ? "bg-green-100 text-green-800 border-green-300" : "bg-green-50 text-green-700 border-green-100"}
                        data-testid={`badge-detected-${skill}`}
                      >
                        <CheckCircle className="h-3 w-3 mr-1" />
                        {skill}
                        {isInDreamJob && <Star className="h-3 w-3 ml-1 fill-green-600 text-green-600" />}
                      </Badge>
                    );
                  })}
                </div>
              )}
              {dreamJob && (
                <p className="text-xs text-slate-400 mt-3 flex items-center gap-1">
                  <Star className="h-3 w-3 fill-green-600 text-green-600" /> = required by {dreamJob.title}
                </p>
              )}
            </CardContent>
          </Card>

          {/* General Missing Skills (only shown when no dream job, or as secondary) */}
          {!dreamJob && (
            <Card className="shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertCircle className="h-5 w-5 text-orange-500" />
                  Skills to Learn
                  <Badge className="bg-orange-50 text-orange-700 border-orange-100 ml-1">{result.missingSkills.length}</Badge>
                </CardTitle>
                <CardDescription>In-demand skills not found in your resume</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {result.missingSkills.map((skill) => (
                    <Badge key={skill} variant="outline" className="bg-orange-50 text-orange-700 border-orange-200" data-testid={`badge-missing-${skill}`}>
                      {skill}
                    </Badge>
                  ))}
                </div>
                <p className="text-sm text-slate-500 mt-4">
                  Visit the <span className="text-blue-600 font-medium">Skill Courses</span> section to find courses for these missing skills.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
