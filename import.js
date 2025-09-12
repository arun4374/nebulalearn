const mysql = require("mysql2/promise");
const fs = require("fs");

async function importData() {
  const pool = await mysql.createPool({
    host: "localhost",
    user: "root",
    password: "Loki@4374",
    database: "job_recommender",
  });

  const data = JSON.parse(fs.readFileSync("jobs.json", "utf8"));

  for (const job of data) {
    // Insert into job_roles
    const [result] = await pool.query(
      `INSERT INTO job_roles (role_name, description, tech_stack, resume_keywords, project_ideas, roadmap_link)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        job.role_name,
        job.description,
        job.tech_stack,
        job.resume_keywords,
        job.project_ideas,
        job.roadmap_link,
      ]
    );
    const roleId = result.insertId;

    // Insert skills
    for (const skill of job.skills) {
      await pool.query(
        `INSERT INTO skills (skill_name, related_role_id) VALUES (?, ?)`,
        [skill, roleId]
      );
    }
  }

  console.log("Data imported successfully!");
  process.exit();
}

importData();
