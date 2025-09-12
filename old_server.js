import express from "express";
import mysql from "mysql2/promise";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// ✅ MySQL connection
const db = await mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "Loki@4374",
  database: "job_recommender"
});

// ✅ OpenAI setup
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ✅ AI: Suggest top job roles
        async function getAIResponse(skills) {

            const prompt = `
                    The user has the following skills: ${skills.join(", ")}.
                    Suggest the top 3 job roles that best match these skills.
                    For each job, give a short role name and a match score (0-100).
                    Respond in JSON array format, like:
                    [
                        { "role": "Backend Developer", "score": 85 },
                        { "role": "Database Engineer", "score": 70 },
                        { "role": "Full Stack Developer", "score": 65 }
                    ]
                    `;
            const aiResponse = await openai.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [
                { role: "system", content: prompt },
                { role: "user", content: prompt }
                ],
                response_format: { type: "json_object" }  // ✅ fixed
            });
            console.log("🔵 Raw AI Response:", aiResponse.choices[0].message.content);

            let data;
                try {
                    data = JSON.parse(aiResponse.choices[0].message.content);
                } catch (err) {
                    console.error("AI JSON Parse Error:", err);
                    return [];
                }

                const jobs = Array.isArray(data) ? data : data.jobs || [];
                console.log("🟢 Parsed Jobs:", jobs);
                return jobs;
        }
    

// ✅ AI: Get details for a job role
async function getAIDetailsForJob(role) {
  const prompt = `
  Provide details for the job role: "${role}".
  Include:
  - description (what the role does),
  - key tech stack,
  - resume keywords,
  - 2 project ideas,
  - one roadmap link (if available).
  
  Respond in JSON like:
  {
    "description": "...",
    "techStack": "Java, Spring, MySQL",
    "resumeKeywords": "Backend, API, SQL",
    "projectIdeas": "Build an API, Design database schema",
    "roadmapLink": "https://roadmap.sh/backend"
  }
  `;

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.7,
  });

  try {
    return JSON.parse(response.choices[0].message.content);
  } catch (e) {
    console.error("AI details parse error:", e);
    return {
      description: "N/A",
      techStack: "",
      resumeKeywords: "",
      projectIdeas: "",
      roadmapLink: ""
    };
  }
}

// ✅ API: Recommend jobs
app.post("/recommend", async (req, res) => {
  try {
    const { skills } = req.body;

    // 1. Step: Ask AI for job role suggestions (just roles)
    const rolePrompt =  `
                    The user has the following skills: ${skills.join(", ")}.
                    Suggest the top 3 (must give me the "3" roles) job roles that best match these skills.
                    For each job, give a short role name and a match score (0-100).
                    Respond in JSON array format, like:
                    [
                        { "role": "Backend Developer", "score": 85 },
                        { "role": "Database Engineer", "score": 70 },
                        { "role": "Full Stack Developer", "score": 65 }
                    ]
                    `;

    const roleResponse = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: rolePrompt }],
      response_format: { type: "json_object" }
    });

    // const aiRoles = JSON.parse(roleResponse.choices[0].message.content).map(
    //   (r) => r.role
    // );

    let aiRoles;
    try {
      const content = roleResponse.choices[0].message.content;
      const parsed = JSON.parse(content);

      // Ensure it's an array
      if (Array.isArray(parsed)) {
        aiRoles = parsed;
      } else if (parsed.roles) {
        aiRoles = parsed.roles;
      } else {
        aiRoles = Object.values(parsed); // fallback if it's object with keys
      }
    } catch (err) {
      console.error("Failed to parse AI roles:", err);
      return res.status(500).json({ error: "AI returned invalid roles" });
    }

    const finalJobs = [];

    // 2. Step: For each role, check if exists in DB
    for (const r of aiRoles) {
        const roles = typeof r === "string" ? r : r.role;
      const [rows] = await db.query("SELECT * FROM jobs WHERE role = ?", [roles]);

      if (rows.length > 0) {
        // ✅ Found in DB → use it
        finalJobs.push(rows[0]);
      } else {
        // ❌ Not in DB → fetch full details from AI
        const detailPrompt = `
                            Provide details for the job role: "${roles}".
                            Include:
                            - description (what the role does),
                            - key tech stack,
                            - resume keywords,
                            - 3 project ideas for short title,
                            - one roadmap link (if available).
                            
                            Respond in JSON like:
                            {   "role": "full stack Developer",
                                "description": "...",
                                "techStack": "Java, Spring, MySQL",
                                "resumeKeywords": "Backend, API, SQL",
                                "projectIdeas": "Build an API, Design database schema",
                                "roadmapLink": "https://roadmap.sh/backend"
                            }
                            `;

        const detailResponse = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: detailPrompt }],
          response_format: { type: "json_object" }
        });

        const job = JSON.parse(detailResponse.choices[0].message.content);

        // --- normalize arrays before insert ---
        const techStack = Array.isArray(job.techStack)
          ? job.techStack.join(", ")
          : job.techStack || "";
        const resumeKeywords = Array.isArray(job.resumeKeywords)
          ? job.resumeKeywords.join(", ")
          : job.resumeKeywords || "";
        const projectIdeas = Array.isArray(job.projectIdeas)
          ? job.projectIdeas.join(", ")
          : job.projectIdeas || "";

        // Insert into DB
        await db.query(
          "INSERT INTO jobs (role, description, techStack, resumeKeywords, projectIdeas, roadmapLink) VALUES (?, ?, ?, ?, ?, ?)",
          [
            job.roles || "",
            job.description || "",
            techStack,
            resumeKeywords,
            projectIdeas,
            job.roadmapLink || ""
          ]
        );

        finalJobs.push(job);
      }
    }

    // 3. Return full details to frontend
    res.json(finalJobs);
  } catch (err) {
    console.error("Error in /recommend:", err);
    res.status(500).json({ error: "Something went wrong" });
  }
});



app.listen(5000, () => console.log("🚀 Server running on port 5000"));
