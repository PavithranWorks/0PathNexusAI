import React, { useState, useCallback, useMemo, useEffect } from "react";
import Header from "../../components/Header";
import { useDropzone } from "react-dropzone";
import { FiUpload, FiFile, FiX, FiCheck, FiCopy } from "react-icons/fi";
import { ImSpinner8 } from "react-icons/im";

/* ---------- Utilities (unchanged logic) ---------- */
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, Number(v || 0)));

const computeATSSocreHeuristic = (result) => {
  if (!result) return 0;
  if (typeof result.ats_score === "number") return clamp(result.ats_score);
  if (typeof result.score === "number") return clamp(result.score);

  const numericKeys = [
    "keyword_match",
    "keywordMatch",
    "keyword_match_percent",
    "keyword_score",
    "formatting_score",
    "formatting",
    "experience_score",
    "experience",
    "education_score",
    "education",
    "similarity",
    "text_similarity",
    "match_percent",
  ];

  const found = numericKeys
    .map((k) => {
      const v = result[k];
      if (typeof v === "number" && !Number.isNaN(v)) return clamp(v);
      if (typeof v === "number" && v > 0 && v <= 1 && !Number.isNaN(v))
        return clamp(v * 100);
      return null;
    })
    .filter((v) => v !== null);

  if (found.length) {
    const avg = found.reduce((a, b) => a + b, 0) / found.length;
    return Math.round(avg);
  }

  if (
    typeof result.keywordsMatched === "number" &&
    typeof result.totalKeywords === "number" &&
    result.totalKeywords > 0
  ) {
    return Math.round((result.keywordsMatched / result.totalKeywords) * 100);
  }

  return 0;
};

/* ---------- Suggestions generator (concise lines) ---------- */
const makeSuggestionLines = (keywords = []) => {
  if (keywords && keywords.length) {
    return keywords.slice(0, 2).map((k) => `Demonstrated ${k} in project: implemented ${k}-based solution with measurable result.`);
  }
  return [
    "Improved reliability by 30% via automated tests and CI pipelines.",
    "Reduced latency 40% by optimizing service X and caching hotspots.",
  ];
};

const generateShortSuggestions = (atsScore, breakdown) => {
  // returns top3 fixes (short) and concise per-section actions (1-2 lines)
  const topFixes = [];
  const sections = {
    Keyword: [],
    Formatting: [],
    Experience: [],
    Education: [],
  };

  // prioritize keywords & formatting
  const km = breakdown?.keywordMatch;
  const fmt = breakdown?.formatting;
  const xp = breakdown?.experience;
  const edu = breakdown?.education;

  // Short top fixes
  if (km === null || km < 50) {
    topFixes.push("1) Add exact job keywords in Skills + top 3 bullets.");
    sections.Keyword.push("Add exact JD terms (title + 6–10 skills).");
    sections.Keyword.push(...makeSuggestionLines(breakdown?.raw?.top_keywords || []));
  } else {
    topFixes.push("1) Maintain exact keywords; embed in achievement bullets.");
    sections.Keyword.push("Keep keywords in Skills and Experience bullets.");
  }

  if (fmt === null || fmt < 60) {
    topFixes.push("2) Simplify formatting: remove images/tables/text boxes.");
    sections.Formatting.push("Use plain fonts (Arial/Helvetica) and plain headings.");
  } else {
    topFixes.push("2) Verify headings are plain text and export clean PDF.");
    sections.Formatting.push("Export PDF from Word/Google Docs (no text boxes).");
  }

  if (xp === null || xp < 60) {
    topFixes.push("3) Make top 3 bullets measurable (Action + metric + result).");
    sections.Experience.push("Convert vague bullets to metrics: 'Reduced X by 22% by...'");
  } else {
    sections.Experience.push("Increase measurable achievements and relevance to JD.");
  }

  if (edu === null || edu < 50) {
    sections.Education.push("Keep degree, institution, year; add relevant coursework if entry-level.");
  } else {
    sections.Education.push("Keep education concise; move lower if experienced.");
  }

  // If low score, reorder topFixes to make keywords first
  if (atsScore < 40) {
    // ensure keywords is first
    if (!topFixes[0].includes("keywords")) topFixes.unshift("1) Add exact job keywords in Skills + top 3 bullets.");
  }

  return { topFixes, sections };
};

/* ---------- Radial (keeps same visual but clean) ---------- */
const RadialProgress = ({ score = 0, size = 160, stroke = 14 }) => {
  const normalized = clamp(score);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (normalized / 100) * circumference;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="mx-auto">
      <defs>
        <linearGradient id="rgrad" x1="0" x2="1">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="60%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>

      <circle cx={size/2} cy={size/2} r={radius} stroke="rgba(255,255,255,0.06)" strokeWidth={stroke} fill="none" />
      <circle
        cx={size/2}
        cy={size/2}
        r={radius}
        stroke="url(#rgrad)"
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={offset}
        style={{ transition: "stroke-dashoffset 900ms ease-out", transform: "rotate(-90deg)", transformOrigin: "50% 50%" }}
      />
      <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle" fontSize={size*0.24} fill="#fff" fontWeight="700">
        {normalized}
      </text>
      <text x="50%" y={size*0.72} dominantBaseline="middle" textAnchor="middle" fontSize={12} fill="rgba(255,255,255,0.6)">
        /100
      </text>
    </svg>
  );
};

/* ---------- Main Component ---------- */
const ResumeScore = () => {
  const [resumeFile, setResumeFile] = useState(null);
  const [jobDescFile, setJobDescFile] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confettiActive, setConfettiActive] = useState(false);

  const onDropResume = useCallback((acceptedFiles) => {
    if (acceptedFiles.length) setResumeFile(acceptedFiles[0]);
  }, []);
  const onDropJobDesc = useCallback((acceptedFiles) => {
    if (acceptedFiles.length) setJobDescFile(acceptedFiles[0]);
  }, []);

  const {
    getRootProps: getResumeRootProps,
    getInputProps: getResumeInputProps,
    isDragActive: isResumeDragActive,
  } = useDropzone({
    onDrop: onDropResume,
    accept: {
      "application/pdf": [".pdf"],
      "application/msword": [".doc", ".docx"],
    },
    maxFiles: 1,
  });

  const {
    getRootProps: getJobDescRootProps,
    getInputProps: getJobDescInputProps,
    isDragActive: isJobDescDragActive,
  } = useDropzone({
    onDrop: onDropJobDesc,
    accept: {
      "application/msword": [".doc", ".docx"],
      "text/plain": [".txt"],
    },
    maxFiles: 1,
  });

  const removeResume = () => setResumeFile(null);
  const removeJobDesc = () => setJobDescFile(null);

  const submitFiles = async () => {
    if (!resumeFile || !jobDescFile) {
      alert("Please upload both files");
      return;
    }
    setIsLoading(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("resume", resumeFile);
      formData.append("job_desc", jobDescFile);
      const response = await fetch("http://127.0.0.1:8000/score_resume/", { method: "POST", body: formData });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Server error: ${response.status} - ${text}`);
      }
      const data = await response.json();
      setResult(data);
      setIsModalOpen(true);
    } catch (err) {
      console.error(err);
      alert("An error occurred while processing your files");
    } finally {
      setIsLoading(false);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setConfettiActive(false);
  };

  const atsScore = useMemo(() => computeATSSocreHeuristic(result), [result]);

  const breakdown = useMemo(() => {
    if (!result) return null;
    const get = (k) => (typeof result[k] === "number" ? Math.round(clamp(result[k])) : null);
    return {
      keywordMatch: get("keyword_match") ?? get("keywordMatch") ?? (typeof result.keywordsMatched === "number" && typeof result.totalKeywords === "number" && result.totalKeywords>0 ? Math.round((result.keywordsMatched/result.totalKeywords)*100) : null),
      formatting: get("formatting_score") ?? get("formatting") ?? null,
      experience: get("experience_score") ?? get("experience") ?? null,
      education: get("education_score") ?? get("education") ?? null,
      raw: result,
    };
  }, [result]);

  // confetti trigger
  useEffect(() => {
    if (isModalOpen && atsScore >= 85) {
      setConfettiActive(true);
      const t = setTimeout(() => setConfettiActive(false), 3000);
      return () => clearTimeout(t);
    }
  }, [isModalOpen, atsScore]);

  // copy helper for section
  const copyText = async (lines = []) => {
    if (!navigator.clipboard) {
      alert("Clipboard not available");
      return;
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      // small feedback
      const el = document.createElement("div");
      el.innerText = "Copied ✔";
      el.style.position = "fixed";
      el.style.right = "20px";
      el.style.bottom = "20px";
      el.style.background = "#111827";
      el.style.color = "#e6eef8";
      el.style.padding = "8px 12px";
      el.style.borderRadius = "8px";
      el.style.zIndex = 9999;
      document.body.appendChild(el);
      setTimeout(() => document.body.removeChild(el), 1500);
    } catch {
      alert("Copy failed.");
    }
  };

  // brief UI-ready suggestions (short)
  const { topFixes, sections } = useMemo(() => generateShortSuggestions(atsScore, breakdown), [atsScore, breakdown]);

  return (
    <>
      <Header />
      <div
        className="min-h-screen bg-cover bg-center text-gray-100"
        style={{ backgroundImage: "url('https://images.pexels.com/photos/1103970/pexels-photo-1103970.jpeg')" }}
      >
        <div className="container mx-auto px-4 py-12">
          <h1 className="text-3xl font-bold mb-6 text-center text-black mt-[40px]">Resume Scoring System</h1>
          <p className="text-center text-black mb-10 max-w-2xl mx-auto">Upload your resume and job description to get a clear ATS compatibility score and a short prioritized action plan.</p>

          {/* upload area (unchanged) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            <div {...getResumeRootProps()} className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${isResumeDragActive ? "border-indigo-500 bg-gray-800" : "border-gray-700 hover:border-indigo-400 hover:bg-gray-800"}`}>
              <input {...getResumeInputProps()} />
              <div className="flex flex-col items-center justify-center space-y-4">
                <FiUpload className="text-4xl text-indigo-400" />
                <h3 className="text-xl font-semibold">Upload Resume</h3>
                <p className="text-black">{isResumeDragActive ? "Drop your resume here" : "Drag & drop your resume (PDF/DOC) or click to browse"}</p>
                <p className="text-sm text-gray-500">PDF or DOC/DOCX only</p>
              </div>
            </div>

            <div {...getJobDescRootProps()} className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${isJobDescDragActive ? "border-indigo-500 bg-gray-800" : "border-gray-700 hover:border-indigo-400 hover:bg-gray-800"}`}>
              <input {...getJobDescInputProps()} />
              <div className="flex flex-col items-center justify-center space-y-4">
                <FiUpload className="text-4xl text-indigo-400" />
                <h3 className="text-xl font-semibold">Upload Job Description</h3>
                <p className="text-black">{isJobDescDragActive ? "Drop the job description here" : "Drag & drop job description (DOC/TXT) or click to browse"}</p>
                <p className="text-sm text-gray-500">DOC/DOCX or TXT only</p>
              </div>
            </div>
          </div>

          {/* preview & submit (unchanged) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            <div className="bg-gray-800 rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center"><FiFile className="mr-2 text-indigo-400" /> Resume</h3>
              {resumeFile ? (
                <div className="flex items-center justify-between bg-gray-700 rounded px-4 py-3">
                  <span className="truncate">{resumeFile.name}</span>
                  <button onClick={removeResume} className="text-red-400 hover:text-red-300"><FiX /></button>
                </div>
              ) : (<p className="text-gray-500 italic">No resume uploaded</p>)}
            </div>

            <div className="bg-gray-800 rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center"><FiFile className="mr-2 text-indigo-400" /> Job Description</h3>
              {jobDescFile ? (
                <div className="flex items-center justify-between bg-gray-700 rounded px-4 py-3">
                  <span className="truncate">{jobDescFile.name}</span>
                  <button onClick={removeJobDesc} className="text-red-400 hover:text-red-300"><FiX /></button>
                </div>
              ) : (<p className="text-gray-500 italic">No job description uploaded</p>)}
            </div>
          </div>

          <div className="text-center mb-8">
            <button onClick={submitFiles} disabled={isLoading || !resumeFile || !jobDescFile} className={`px-8 py-3 rounded-full font-bold text-lg flex items-center mx-auto ${isLoading || !resumeFile || !jobDescFile ? "bg-gray-700 text-gray-500 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700 text-white"}`}>
              {isLoading ? <><ImSpinner8 className="animate-spin mr-2" /> Processing...</> : <>Get Resume Score</>}
            </button>
          </div>
        </div>

        {/* ================= RESULT MODAL: simplified, easier to read ================= */}
        {isModalOpen && result && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeModal} />
            <div className="relative z-10 w-full max-w-4xl rounded-2xl overflow-hidden bg-gradient-to-b from-gray-900/90 to-gray-900/100 border border-white/6 shadow-xl">
              {/* header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/6">
                <div className="flex items-center gap-3">
                  <div className="bg-white/8 rounded-full p-2">
                    <FiCheck className="text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-white">ATS Result</h3>
                    <p className="text-sm text-gray-300">Quick prioritized fixes & per-section actions</p>
                  </div>
                </div>
                <button onClick={closeModal} className="text-gray-300 hover:text-white p-2 rounded"><FiX /></button>
              </div>

              <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Column A: big radial + badge */}
                <div className="flex flex-col items-center gap-4">
                  <div className="bg-gradient-to-br from-white/3 to-white/6 p-4 rounded-xl border border-white/6">
                    <RadialProgress score={atsScore} size={180} stroke={16} />
                  </div>
                  <div className="text-center">
                    <div className="text-sm text-gray-300">ATS Score (out of 100)</div>
                    <div className={`mt-2 inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold ${atsScore>=85 ? "bg-emerald-600/15 text-emerald-300" : atsScore>=60 ? "bg-yellow-500/10 text-yellow-300" : "bg-red-600/10 text-red-300"}`}>
                      {atsScore>=85 ? "Excellent" : atsScore>=60 ? "Good" : "Needs Improvement"}
                    </div>
                  </div>

                  {/* top issues short list */}
                  <div className="w-full bg-gray-800/60 p-3 rounded-lg border border-white/6 mt-3">
                    <h4 className="text-sm font-semibold text-white mb-2">Top 3 Fixes (do these first)</h4>
                    <ol className="list-decimal pl-5 text-sm text-gray-300 space-y-1">
                      {topFixes.map((t, i) => <li key={i}>{t}</li>)}
                    </ol>
                  </div>
                </div>

                {/* Column B: Action steps (clear, numbered, bold) */}
                <div className="md:col-span-2 grid grid-cols-1 gap-4">
                  <div className="bg-gray-800/60 p-4 rounded-lg border border-white/6">
                    <h4 className="text-base font-semibold text-white mb-2">Immediate Action Plan — concise</h4>
                    <div className="space-y-2 text-sm text-gray-300">
                      <div><strong>1.</strong> Add exact JD keywords in a 'Key Skills' line near the top and use the exact job title.</div>
                      <div><strong>2.</strong> Make top 3 bullets for most recent role measurable (Action + Metric + Result).</div>
                      <div><strong>3.</strong> Re-export resume as clean PDF: no images, no text boxes, plain headings.</div>
                    </div>
                  </div>

                  {/* Column C: Section cards (copyable short actions) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "Keyword", value: breakdown?.keywordMatch, lines: sections.Keyword || ["Add 6–10 exact JD keywords in Skills and in bullets."] },
                      { name: "Formatting", value: breakdown?.formatting, lines: sections.Formatting || ["Remove images & tables; use plain headings; export PDF from Word."] },
                      { name: "Experience", value: breakdown?.experience, lines: sections.Experience || ["Use measurable bullets: 'Reduced X by 22% by...'."] },
                      { name: "Education", value: breakdown?.education, lines: sections.Education || ["Keep degree, institution, year; add coursework for entry-level."] },
                    ].map((card) => {
                      const value = typeof card.value === "number" ? clamp(card.value) : null;
                      return (
                        <div key={card.name} className="bg-gray-800/60 p-3 rounded-lg border border-white/6 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="text-sm font-semibold text-white">{card.name}</div>
                                <div className="text-xs text-gray-400 mt-0.5">{value !== null ? `${value}%` : "N/A"}</div>
                              </div>
                              <button onClick={() => copyText(card.lines)} title="Copy suggested lines" className="text-indigo-200 hover:text-white bg-indigo-600/10 px-2 py-1 rounded text-sm inline-flex items-center gap-2">
                                <FiCopy /> Copy
                              </button>
                            </div>

                            <div className="mt-3 text-sm text-gray-300 space-y-1">
                              {card.lines.slice(0, 2).map((l, i) => <div key={i}>• {l}</div>)}
                            </div>
                          </div>

                          {/* small progress bar */}
                          <div className="w-full mt-3">
                            <div className="w-full bg-white/5 h-2 rounded overflow-hidden">
                              <div style={{ width: `${value !== null ? value : 0}%` }} className="h-2 bg-gradient-to-r from-indigo-500 to-pink-500 transition-all duration-700" />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* footer */}
              <div className="flex items-center justify-end gap-3 p-4 border-t border-white/6 bg-gray-900/60">
                <button onClick={closeModal} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium">Done</button>
              </div>

              {/* confetti simple overlay */}
              {confettiActive && (
                <div className="pointer-events-none absolute inset-0 z-50">
                  {Array.from({ length: 22 }).map((_, i) => (
                    <span key={i} className="confetti-piece" style={{
                      left: `${Math.random() * 100}%`,
                      background: i%3===0 ? "#ff7ab6" : i%3===1 ? "#7c3aed" : "#60a5fa",
                      animationDelay: `${Math.random()*0.5}s`
                    }} />
                  ))}
                  <style>{`
                    .confetti-piece {
                      position: absolute;
                      top: -10%;
                      width: 8px;
                      height: 16px;
                      border-radius: 2px;
                      opacity: 0.95;
                      transform: rotate(0deg);
                      animation: confDrop 2.2s linear forwards, confSpin 1.4s linear infinite;
                    }
                    @keyframes confDrop { to { transform: translateY(120vh) rotate(720deg); opacity: 0.95; } }
                    @keyframes confSpin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
                  `}</style>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default ResumeScore;
