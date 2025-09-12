import express from "express";
import mysql from "mysql2/promise";
import cors from "cors";
import dotenv, { parse } from "dotenv";
import OpenAI from "openai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// ---------------------------
// MySQL connection
// ---------------------------
const db = await mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "Loki@4374",
  database: "job_recommender",
});


// OpenAI setup

if (!process.env.OPENAI_API_KEY) {
  console.error("❌ OPENAI_API_KEY is missing!");
  process.exit(1);
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});


// Helper: Get top job roles from AI

async function getAIJobRoles(skills) {
  const prompt = `
User skills: ${skills.join(", ")}
Suggest top 3 matching job roles with short name & score (0-100).
Respond only as JSON array:
[
  { "role": "Backend Developer", "score": 85 },
  { "role": "Database Engineer", "score": 70 },
  { "role": "Full Stack Developer", "score": 65 }
]
`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const content = response.choices[0].message.content;
    const parsed = JSON.parse(content);
    console.log(content);


    if (Array.isArray(parsed)) {
        return parsed;
    } else if (parsed.roles && Array.isArray(parsed.roles)) {
        return parsed.roles;
    } else if(parsed.jobs && Array.isArray(parsed.jobs)){
        return parsed.jobs;
    }else {
        console.warn("⚠️ Unexpected AI format:", parsed);
        return [];
    }

  } catch (err) {
    console.error("❌ AI Job Roles Error:", err);
    return [];
  }
}

// ---------------------------
// Helper: Get full job details from AI
// ---------------------------
async function getAIDetailsForJob(roleName) {
  const prompt = `
Provide details for the job role: "${roleName}".
Include:
- description
- key tech stack (as array)
- resume keywords (as array)
- 2-3 project ideas (each with title + description)
- roadmap link if available

Respond as JSON:
{
  "role": "${roleName}",
  "description": "...",
  "techStack": ["Tech1", "Tech2"],
  "resumeKeywords": ["Keyword1", "Keyword2"],
  "projectIdeas": [
    { "title": "Project Title 1", "description": "..." },
    { "title": "Project Title 2", "description": "..." }
  ],
  "roadmapLink": "..."
}
`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      response_format: { type: "json_object" },
    });

    const job = JSON.parse(response.choices[0].message.content);

    return {
      role: job.role || roleName,
      description: job.description || "",
      techStack: Array.isArray(job.techStack) ? job.techStack : [job.techStack].filter(Boolean),
      resumeKeywords: Array.isArray(job.resumeKeywords) ? job.resumeKeywords : [job.resumeKeywords].filter(Boolean),
      projectIdeas: Array.isArray(job.projectIdeas) ? job.projectIdeas : [],
      roadmapLink: job.roadmapLink || "",
    };
  } catch (err) {
    console.error("❌ AI job details error for", roleName, err);
    return null;
  }
}

// ---------------------------
// API: /recommend (minimal data)
// ---------------------------
app.post("/recommend", async (req, res) => {
  try {
    const { skills } = req.body;
    if (!skills || !Array.isArray(skills) || skills.length === 0) {
      return res.status(400).json({ error: "Skills array required" });
    }

    const aiRoles = await getAIJobRoles(skills);
    console.log("AI suggetion roles: ",aiRoles);
    const finalJobs = [];

    for (const r of aiRoles) {
      const roleName = typeof r === "string" ? r : r.role;
      const score = r.score || null;

      // Check DB
      const [rows] = await db.query(
        "SELECT * FROM job_roles WHERE LOWER(role_name) = ?",
        [roleName.toLowerCase()]
      );

      function safeParse(value) {
        if (!value) return [];
        if (typeof value === "string") {
            try {
            return JSON.parse(value);
            } catch {
            return [];
            }
        }
        return value; // already an object/array
        }


      if (rows.length > 0) {
        const row = rows[0];
        finalJobs.push({
          role: row.role_name,
          score,
          preview: row.description.substring(0, 120) + "...",
          projectIdeas: safeParse(row.project_ideas).map(
          (p) => (typeof p === "string" ? p : p.title)
          ),
        });
      } else {
        // Not in DB → fetch from AI
        const jobDetails = await getAIDetailsForJob(roleName);
        console.log(jobDetails);
        if (jobDetails) {
          await db.query(
            "INSERT INTO job_roles (role_name, description, tech_stack, resume_keywords, project_ideas, roadmap_link) VALUES (?, ?, ?, ?, ?, ?)",
            [
              jobDetails.role,
              jobDetails.description,
              JSON.stringify(jobDetails.techStack),
              JSON.stringify(jobDetails.resumeKeywords),
              JSON.stringify(jobDetails.projectIdeas),
              jobDetails.roadmapLink,
            ]
          );

          finalJobs.push({
            role: jobDetails.role,
            score,
            preview: jobDetails.description.substring(0, 120) + "...",
            projectIdeas: jobDetails.projectIdeas.map(
              (p) => (typeof p === "string" ? p : p.title)
            ),
          });
        }
      }
    }
    console.log(finalJobs);
    res.json(finalJobs);
  } catch (err) {
    console.error("❌ Error in /recommend:", err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

// ---------------------------
// API: /job/:role (full details)
// ---------------------------
app.get("/job/:role", async (req, res) => {

  try {
    const { role } = req.params;
    const [rows] = await db.query(
      "SELECT * FROM job_roles WHERE LOWER(role_name) = ?",
      [role.toLowerCase()]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Job not found" });
    }

    function safeParse(value) {
        if (!value) return [];
        if (typeof value === "string") {
            try {
            return JSON.parse(value);
            } catch {
            return [];
            }
        }
        return value; // already an object/array
    }

    const job = rows[0];
    res.json({
        role: job.role_name,
        description: job.description,
        techStack: safeParse(job.tech_stack),
        resumeKeywords: safeParse(job.resume_keywords),
        projectIdeas: safeParse(job.project_ideas),
        roadmapLink: job.roadmap_link,
    });

  } catch (err) {
    console.error("❌ Error in /job/:role:", err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

// ---------------------------
// API: /jobs (browse all)
// ---------------------------
app.get("/jobs", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM job_roles ORDER BY role_name ASC");

    const jobs = rows.map((row) => ({
      role: row.role_name,
      preview: row.description.substring(0, 120) + "...",
      projectIdeas: JSON.parse(row.project_ideas || "[]").map(
        (p) => (typeof p === "string" ? p : p.title)
      ),
      roadmapLink: row.roadmap_link || null,
    }));

    res.json(jobs);
  } catch (err) {
    console.error("❌ Error in /jobs:", err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

// ---------------------------
// Start server
// ---------------------------
app.listen(5000, () => console.log("🚀 Server running on port 5000"));
