import { clerkClient, getAuth } from "@clerk/express";
import { 
  openai, 
  chatModel, 
  createChatCompletion,
  isOpenAIProvider 
} from "../configs/openai.js";
import sql from "../configs/db.js";
import {
  dbInitPromise,
  requirePersistentDatabase
} from "../services/dbHelper.js";
import { consumeAiUsage } from "../middlewares/aiUsage.js";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
// Ensure Vercel bundles the canvas dependency that pdf-parse loads dynamically.
require("@napi-rs/canvas");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");
const PDFDocument = require("pdfkit");

// Defensive helper to parse PDF using either pdf-parse v1 (function) or v2 (class)
const extractTextFromPdf = async (buffer) => {
  if (pdfParse && typeof pdfParse.PDFParse === 'function') {
    console.log("📄 Parsing PDF using pdf-parse v2+ PDFParse class API");
    const parser = new pdfParse.PDFParse({ data: buffer });
    const textResult = await parser.getText();
    return textResult.text;
  }
  
  const pdfParseFn = typeof pdfParse === 'function' ? pdfParse : (pdfParse.default || pdfParse);
  if (typeof pdfParseFn === 'function') {
    console.log("📄 Parsing PDF using pdf-parse v1 standard function API");
    const parsedData = await pdfParseFn(buffer);
    return parsedData.text;
  }
  
  throw new Error("Unable to locate a valid PDF parsing function or class in 'pdf-parse' package.");
};

// Helper to clean JSON string returned by AI models
const cleanJsonString = (str) => {
  if (!str) return "";
  return str
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
};

const respondWithAiError = (res, error, action) => {
  const isConfigurationError = error?.code === 'AI_NOT_CONFIGURED';
  const isDatabaseUnavailable = error?.code === 'DATABASE_UNAVAILABLE';
  console.error(`${action} failed:`, error?.status ? `HTTP ${error.status}` : '', error?.code || error?.name || 'UNKNOWN_ERROR');
  return res.status(isConfigurationError || isDatabaseUnavailable ? 503 : 500).json({
    success: false,
    message: isConfigurationError
      ? 'AI generation is not configured on the server.'
      : isDatabaseUnavailable
        ? 'Persistent storage is unavailable; generated work cannot be saved.'
        : 'The AI request could not be completed.'
  });
};

export const getDashboardOverview = async (req, res) => {
  const { userId } = req;
  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  try {
    await dbInitPromise;
    const [recentCreations, [summary]] = await Promise.all([
      sql`
        SELECT id, prompt, content, type, created_at
        FROM creations
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT 10
      `,
      sql`
        SELECT
          COUNT(*)::int AS total_creations,
          COUNT(*) FILTER (
            WHERE created_at >= date_trunc('month', CURRENT_TIMESTAMP)
          )::int AS creations_this_month
        FROM creations
        WHERE user_id = ${userId}
      `
    ]);

    const totalCreations = Number(summary?.total_creations);
    const creationsThisMonth = Number(summary?.creations_this_month);
    if (
      !Number.isSafeInteger(totalCreations) ||
      !Number.isSafeInteger(creationsThisMonth) ||
      totalCreations < 0 ||
      creationsThisMonth < 0
    ) {
      throw new Error("Dashboard creation counts returned invalid values.");
    }

    return res.json({
      success: true,
      data: {
        creations: recentCreations,
        totalCreations,
        creationsThisMonth
      }
    });
  } catch (error) {
    console.error("getDashboardOverview failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(503).json({
      success: false,
      message: "Workspace activity is unavailable right now."
    });
  }
};

// ==========================================
// SECTION 1: AI ARTICLE GENERATOR CONTROLLER
// ==========================================
export const generateArticle = async (req, res) => {
  try {
    const { userId } = req;
    const { prompt, length } = req.body || {};

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ success: false, message: "Prompt is required." });
    }

    const requestedLength = Number(length);
    const maxTokens = Number.isInteger(requestedLength)
      ? Math.min(Math.max(requestedLength, 100), 4000)
      : 500;

    await dbInitPromise;
    requirePersistentDatabase();
    if (!await consumeAiUsage(req, res)) return;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: maxTokens,
    });

    const content = response.choices[0].message.content;

    await sql`INSERT INTO creations (user_id, prompt, content, type) VALUES (${userId}, ${prompt}, ${content}, 'article')`;

    return res.json({ success: true, content });

  } catch (error) {
    return respondWithAiError(res, error, "generateArticle");
  }
};

// ==========================================
// SECTION 2: AI PLAN GENERATOR CONTROLLER
// ==========================================
export const generatePlan = async (req, res) => {
  try {
    const { prompt } = req.body || {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ success: false, message: "Prompt is required." });
    }
    if (!await consumeAiUsage(req, res)) return;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        {
          role: "system",
          content: "Return one valid JSON object describing a project plan with root, techStack, and bashCommand fields. Do not include markdown or extra text."
        },
        { role: "user", content: prompt.trim() }
      ],
      temperature: 0.3
    });
    const plan = JSON.parse(cleanJsonString(response.choices[0].message.content));
    return res.json({ success: true, plan });
  } catch (error) {
    return respondWithAiError(res, error, "generatePlan");
  }
};

// ==========================================
// SECTION 3: AI WORKFLOW BUILDER CONTROLLER
// ==========================================
export const generateWorkflow = async (req, res) => {
  try {
    const { userId } = req;
    const { userPrompt } = req.body || {};

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (typeof userPrompt !== 'string' || !userPrompt.trim()) {
      return res.status(400).json({ success: false, message: "userPrompt is required" });
    }
    if (!await consumeAiUsage(req, res)) return;

    const systemPrompt = `You are a professional software architect. Your task is to analyze the user's project idea and generate a complete structured development roadmap and workflow.
You must output a single JSON object. Do not include any markdown styling, code blocks, or extra text. Output strictly valid JSON.
 conformed to the requested schema.`;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        { role: "system", content: "You output strictly valid JSON conforming to the requested schema. No conversational filler or markdown formatting." },
        { role: "user", content: `${systemPrompt}\n\nProject idea: ${userPrompt}` }
      ],
      temperature: 0.3
    });

    const resultText = cleanJsonString(response.choices[0].message.content);
    const parsedData = JSON.parse(resultText);

    return res.json({ success: true, plan: parsedData });
  } catch (error) {
    return respondWithAiError(res, error, "generateWorkflow");
  }
};

export const createWorkflow = async (req, res) => {
  try {
    const { userPrompt, prompt, configs, outputMode = 'both' } = req.body || {};
    const finalPrompt = userPrompt || prompt;
    const isFastTextMode = outputMode === 'text';

    if (typeof finalPrompt !== 'string' || !finalPrompt.trim()) {
      return res.status(400).json({ success: false, message: "Prompt is required" });
    }
    if (!await consumeAiUsage(req, res)) return;

    const systemPrompt = `You are a professional software architect. Your task is to analyze the user's project idea and generate a complete structured development roadmap and workflow.
You must output a single JSON object. Do not include any markdown styling, code blocks, or extra text. Output strictly valid JSON.

The JSON schema must be exactly:
{
  "root": {
    "id": "workflow",
    "label": "workflow",
    "children": [
      {
        "id": "planning",
        "label": "Planning",
        "color": "#ec4899",
        "children": [
          {
            "id": "p1",
            "label": "Project Scope Definition",
            "details": "Details here...",
            "tools": ["Miro"],
            "features": ["Scope setup"],
            "databaseTables": [],
            "apiEndpoints": [],
            "testingTools": [],
            "deploymentTools": []
          }
        ]
      },
      {
        "id": "design",
        "label": "Design",
        "color": "#3b82f6",
        "children": []
      },
      {
        "id": "implementation",
        "label": "Implementation",
        "color": "#10b981",
        "children": []
      },
      {
        "id": "testing",
        "label": "Testing",
        "color": "#f59e0b",
        "children": []
      },
      {
        "id": "deployment",
        "label": "Deployment",
        "color": "#f97316",
        "children": []
      },
      {
        "id": "maintenance",
        "label": "Maintenance",
        "color": "#a855f7",
        "children": []
      }
    ]
  },
  "techStack": {
    "frontend": "Frontend details",
    "backend": "Backend details",
    "database": "Database details",
    "hosting": "Hosting details",
    "aiTools": "AI details",
    "devTools": "Dev details"
  },
  "techStackDetails": [
    {
      "name": "React",
      "category": "Frontend",
      "whyToUse": "Easy to build complex UI.",
      "alternatives": ["Vue"],
      "rating": 5
    }
  ],
  "bashCommand": "mkdir custom-project && cd custom-project"
}`;

    const sectionLabels = {
      flowchart: "Visual flowchart",
      techStack: "Technology stack",
      bashCommands: "Setup commands",
      databaseDesign: "Database design",
      apiStructure: "REST API structure",
      folderStructure: "Folder structure",
      deploymentPlan: "Deployment plan"
    };
    const preferenceDetails = configs && typeof configs === 'object'
      ? Object.entries(sectionLabels)
        .map(([key, label]) => `${label}: ${configs[key] === true ? 'include' : 'omit or leave empty'}`)
        .join('\n')
      : 'No section preferences were provided; include all sections.';
    const modeInstruction = isFastTextMode
      ? '\n\nFast Text Flow mode: keep the JSON compact to save tokens and time. Provide 1 concise task per phase, 1 short sentence per details field, and at most 3 items in techStackDetails.'
      : '';
    const userPromptContent = `${systemPrompt}${modeInstruction}\n\nOutput preferences:\n${preferenceDetails}\n\nProject: ${finalPrompt.trim()}`;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        { role: "system", content: "You output strictly valid JSON conforming to the requested schema. No conversational filler or markdown formatting." },
        { role: "user", content: userPromptContent }
      ],
      temperature: 0.3,
      ...(isFastTextMode ? { max_tokens: 1800 } : {})
    });

    const resultText = cleanJsonString(response.choices[0].message.content);
    const parsedData = JSON.parse(resultText);

    return res.json({
      success: true,
      workflow: parsedData,
      plan: parsedData
    });
  } catch (error) {
    return respondWithAiError(res, error, "createWorkflow");
  }
};

// ==========================================
// SECTION 4: AI IMAGE GENERATOR CONTROLLER
// ==========================================
export const generateImage = async (req, res) => {
  try {
    const { userId } = req;
    const { prompt, style } = req.body || {};

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ success: false, message: "Prompt is required" });
    }

    await dbInitPromise;
    requirePersistentDatabase();
    if (!await consumeAiUsage(req, res)) return;

    const finalPrompt = style && style !== 'None' 
      ? `${prompt}, high-fidelity ${style} style, futuristic premium AI SaaS style, 8k resolution, photorealistic` 
      : `${prompt}, futuristic premium AI SaaS style, 8k resolution, photorealistic`;

    let imageUrl;
    
    // Attempt DALL-E 3 synthesis only when the active client is official OpenAI
    try {
      if (isOpenAIProvider) {
        console.log("🎨 Synthesizing image with official OpenAI DALL-E 3...");
        const response = await openai.images.generate({
          model: "dall-e-3",
          prompt: finalPrompt,
          n: 1,
          size: "1024x1024"
        });
        imageUrl = response.data[0].url;
      } else {
        throw new Error("Using fallback rendering model");
      }
    } catch (dalleErr) {
      console.warn("DALL-E image generation failed; using image rendering fallback:", dalleErr?.code || dalleErr?.name || "UNKNOWN_ERROR");
      const seed = Math.floor(Math.random() * 1000000);
      imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=1024&height=1024&nologo=true&seed=${seed}`;
    }

    await sql`INSERT INTO creations (user_id, prompt, content, type) VALUES (${userId}, ${prompt}, ${imageUrl}, 'image')`;

    return res.json({
      success: true,
      imageUrl: imageUrl
    });
  } catch (error) {
    return respondWithAiError(res, error, "generateImage");
  }
};

// ==========================================
// COMMUNITY CREATIONS GALLERY CONTROLLERS
// ==========================================
export const getCommunityCreations = async (req, res) => {
  try {
    let viewerId = null;
    try {
      viewerId = getAuth(req)?.userId || null;
    } catch {
      viewerId = null;
    }

    const scope = req.query.scope === 'mine' ? 'mine' : 'all';
    const sort = req.query.sort === 'popular' ? 'popular' : 'newest';
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const searchPattern = rawQuery ? `%${rawQuery}%` : null;

    if (scope === 'mine' && !viewerId) {
      return res.json({ success: true, creations: [] });
    }

    await dbInitPromise;
    requirePersistentDatabase();

    const rows = scope === 'mine'
      ? await sql`
          SELECT
            c.id,
            c.prompt,
            c.content,
            c.type,
            c.created_at,
            (c.user_id = ${viewerId}) AS is_mine,
            COUNT(cl.user_id)::int AS likes_count,
            BOOL_OR(cl.user_id = ${viewerId}) AS liked_by_me
          FROM creations c
          LEFT JOIN creation_likes cl ON cl.creation_id = c.id
          WHERE c.type = 'image'
            AND c.user_id = ${viewerId}
            AND (${searchPattern}::text IS NULL OR c.prompt ILIKE ${searchPattern})
          GROUP BY c.id
          ORDER BY
            CASE WHEN ${sort}::text = 'popular' THEN COUNT(cl.user_id)::int ELSE 0 END DESC,
            c.created_at DESC
          LIMIT 60
        `
      : await sql`
          SELECT
            c.id,
            c.prompt,
            c.content,
            c.type,
            c.created_at,
            COALESCE(c.user_id = ${viewerId}::text, FALSE) AS is_mine,
            COUNT(cl.user_id)::int AS likes_count,
            COALESCE(BOOL_OR(cl.user_id = ${viewerId}::text), FALSE) AS liked_by_me
          FROM creations c
          LEFT JOIN creation_likes cl ON cl.creation_id = c.id
          WHERE c.type = 'image'
            AND (${searchPattern}::text IS NULL OR c.prompt ILIKE ${searchPattern})
          GROUP BY c.id
          ORDER BY
            CASE WHEN ${sort}::text = 'popular' THEN COUNT(cl.user_id)::int ELSE 0 END DESC,
            c.created_at DESC
          LIMIT 60
        `;

    return res.json({
      success: true,
      creations: rows.map((row) => ({
        id: row.id,
        prompt: row.prompt,
        content: row.content,
        type: row.type,
        created_at: row.created_at,
        likesCount: Number(row.likes_count || 0),
        likedByMe: Boolean(row.liked_by_me),
        isMine: Boolean(row.is_mine)
      }))
    });
  } catch (error) {
    console.error("getCommunityCreations failed:", error?.status ? `HTTP ${error.status}` : '', error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(503).json({
      success: false,
      message: "Community creations are temporarily unavailable."
    });
  }
};

export const toggleCreationLike = async (req, res) => {
  try {
    const { userId } = req;
    const creationId = Number(req.params.id);

    if (!userId) {
      return res.status(401).json({ success: false, message: "Please sign in to like creations." });
    }
    if (!Number.isInteger(creationId) || creationId <= 0) {
      return res.status(400).json({ success: false, message: "Invalid creation ID." });
    }

    await dbInitPromise;
    requirePersistentDatabase();

    const [exists] = await sql`SELECT id FROM creations WHERE id = ${creationId} AND type = 'image'`;
    if (!exists) {
      return res.status(404).json({ success: false, message: "Creation not found." });
    }

    const [existingLike] = await sql`
      SELECT 1 FROM creation_likes
      WHERE creation_id = ${creationId} AND user_id = ${userId}
    `;

    let liked;
    if (existingLike) {
      await sql`
        DELETE FROM creation_likes
        WHERE creation_id = ${creationId} AND user_id = ${userId}
      `;
      liked = false;
    } else {
      await sql`
        INSERT INTO creation_likes (creation_id, user_id)
        VALUES (${creationId}, ${userId})
        ON CONFLICT (creation_id, user_id) DO NOTHING
      `;
      liked = true;
    }

    const [summary] = await sql`
      SELECT COUNT(*)::int AS likes_count
      FROM creation_likes
      WHERE creation_id = ${creationId}
    `;

    return res.json({
      success: true,
      liked,
      likesCount: Number(summary?.likes_count || 0)
    });
  } catch (error) {
    console.error("toggleCreationLike failed:", error?.status ? `HTTP ${error.status}` : '', error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(503).json({
      success: false,
      message: "Could not update like right now."
    });
  }
};

// ==========================================
// SECTION 5: BACKGROUND REMOVER CONTROLLER
// ==========================================
export const removeBackground = async (req, res) => {
  try {
    let base64Image = req.body.image;

    // Handle direct file uploads via Multer
    if (req.file) {
      base64Image = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      console.log("📂 Multer upload captured in removeBackground");
    }

    if (!base64Image) {
      return res.status(400).json({ success: false, message: "No image file or base64 representation provided" });
    }
    if (!await consumeAiUsage(req, res)) return;

    // Mirror image data back to be rendered interactively on high fidelity client canvas chroma mask
    res.json({
      success: true,
      processedImage: base64Image
    });
  } catch (error) {
    console.error("removeBackground failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(500).json({ success: false, message: "The image could not be processed." });
  }
};

// ==========================================
// SECTION 6: RESUME REVIEWER CONTROLLER
// ==========================================
export const reviewResume = async (req, res) => {
  try {
    const body = req.body || {};
    let resumeText = typeof body.resumeText === 'string' ? body.resumeText : "";
    const { jobDescription } = body;

    // Handle direct file uploads in memory buffers
    if (req.file) {
      const buffer = req.file.buffer;
      const fileName = req.file.originalname.toLowerCase();
      
      if (fileName.endsWith('.pdf')) {
        try {
          resumeText = await extractTextFromPdf(buffer);
        } catch (pdfErr) {
          console.error("PDF parsing failed:", pdfErr?.code || pdfErr?.name || "UNKNOWN_ERROR");
          return res.status(400).json({ success: false, message: "Failed to parse the uploaded PDF file." });
        }
      } else if (fileName.endsWith('.docx')) {
        try {
          const parsedData = await mammoth.extractRawText({ buffer });
          resumeText = parsedData.value;
        } catch (docxErr) {
          console.error("DOCX parsing failed:", docxErr?.code || docxErr?.name || "UNKNOWN_ERROR");
          return res.status(400).json({ success: false, message: "Failed to parse the uploaded DOCX file." });
        }
      } else {
        // Plain text buffer conversion
        resumeText = buffer.toString('utf-8');
      }
    }

    if (!resumeText || !resumeText.trim()) {
      return res.status(400).json({ success: false, message: "Resume text content is empty or unsupported" });
    }
    if (!await consumeAiUsage(req, res)) return;

    const targetJob = jobDescription || "General Professional Software Engineer / Developer role";

    const systemPrompt = `You are a Senior Executive Recruiter and professional ATS (Applicant Tracking System) Analyzer.
Evaluate the following resume text against the target job profile: "${targetJob}".
Analyze and extract skills, education, projects, experience, keywords, missing keywords, formatting issues, grammar suggestions, improvement suggestions, and an ATS score out of 100.
Also, provide a fully polished, rewritten Markdown resume that optimizes their experience with measurable metrics.

You MUST return a single valid JSON object. Do not wrap in markdown code blocks or add any conversational filler.
The JSON schema MUST match:
{
  "atsScore": 85,
  "skills": ["React", "Node.js", "Express", "PostgreSQL"],
  "education": ["BS in Computer Science, State University"],
  "projects": ["Nexora AI: Multi-model AI SaaS suite built with React & Express"],
  "experience": ["Senior Engineer at Tech Corp (2022-Pres): Led migration to microservices"],
  "keywords": ["Node.js", "Express", "API Design", "Architecture"],
  "missingKeywords": ["AWS", "Docker", "CI/CD"],
  "formattingIssues": ["Add visual section separators", "Keep bullet points consistent"],
  "grammarSuggestions": ["Change passive voice in experience section to action verbs"],
  "improvementSuggestions": ["Incorporate quantitative metrics (e.g. improved speed by 40%)"],
  "improvedResume": "# Professional Resume\\n\\nDetailed professional markdown content..."
}`;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        { role: "system", content: "You output strictly valid JSON conforming to the requested schema. No conversational filler or markdown formatting." },
        { role: "user", content: `${systemPrompt}\n\nResume Text:\n${resumeText}` }
      ],
      response_format: { type: "json_object" },
      temperature: 0.4
    });

    const resultText = cleanJsonString(response.choices[0].message.content);
    const parsedData = JSON.parse(resultText);

    return res.json({
      success: true,
      analysis: parsedData
    });
  } catch (error) {
    return respondWithAiError(res, error, "reviewResume");
  }
};

// ==========================================
// SECTION 6a: LIVE RESUME MODIFIER CONTROLLER
// ==========================================
export const modifyResume = async (req, res) => {
  try {
    const { resumeText, prompt, jobDescription } = req.body || {};

    if (typeof resumeText !== 'string' || !resumeText.trim()) {
      return res.status(400).json({ success: false, message: "Resume text is empty or missing" });
    }
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ success: false, message: "User prompt is empty or missing" });
    }
    if (!await consumeAiUsage(req, res)) return;

    const targetJob = typeof jobDescription === 'string' && jobDescription.trim()
      ? jobDescription.trim()
      : "General Professional Software Engineer / Developer role";

    const systemPrompt = `You are a professional executive resume writer and ATS optimizer.
Your task is to take the provided resume in Markdown/text and update/edit it live based on the user's specific request: "${prompt}".
Target Job Role: "${targetJob}".

Ensure you:
1. Incorporate the requested change perfectly (e.g., adding a specific React project, modifying the summary, adding internship experience, making the resume ATS friendly).
2. Keep the formatting highly professional, polished, and optimized for ATS systems.
3. Keep the content detailed, and use quantitative achievements (e.g. "improved query performance by 30%").
4. Output the updated resume in standard professional Markdown.

Your entire response should be in pure, standard Markdown only. Do not wrap in markdown code blocks (e.g., do not start with \`\`\`markdown) and do not output conversational filler or introductions. Just output the clean, modified Markdown resume content directly.`;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        { role: "system", content: "You update resumes in Markdown based on user instructions. You only return the raw updated Markdown content with no conversation, code blocks, or comments." },
        { role: "user", content: `${systemPrompt}\n\nCurrent Resume Text:\n${resumeText}` }
      ],
      temperature: 0.5
    });

    const updatedResume = response.choices[0].message.content;

    return res.json({
      success: true,
      updatedResume: updatedResume
    });
  } catch (error) {
    return respondWithAiError(res, error, "modifyResume");
  }
};

// ==========================================
// SECTION 6b: AI RESUME GENERATOR CONTROLLER
// ==========================================
export const generateResume = async (req, res) => {
  try {
    const { name, skills, projects, education, experience, jobTitle } = req.body || {};

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, message: "Full Name is required to build a resume." });
    }
    if (!await consumeAiUsage(req, res)) return;

    const targetTitle = jobTitle || "Professional Developer / Engineer";

    const systemPrompt = `You are a professional executive resume writer and ATS optimizer.
Create a beautifully structured, professionally written, and high-impact resume in Markdown.
Incorporate action verbs, quantitative achievements, and optimize keywords for a "${targetTitle}" role.

Details to include:
- Name: ${name}
- Skills: ${skills || "None provided"}
- Projects: ${projects || "None provided"}
- Education: ${education || "None provided"}
- Experience: ${experience || "None provided"}

Output format:
Your response should be in pure, standard Markdown. Use clear headings (# for Name, ## for Sections) and bullet points for lists. Do not include conversational filler or extra metadata.`;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        { role: "system", content: "You generate professional resumes in Markdown. Do not output conversational text or introductions." },
        { role: "user", content: systemPrompt }
      ],
      temperature: 0.5
    });

    const markdownResume = response.choices[0].message.content;

    // Dynamically compile Markdown to beautifully typeset PDF via PDFKit
    const pdfBuffer = await new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const buffers = [];
        doc.on('data', chunk => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', err => reject(err));

        // Styling Layout Configuration
        doc.fillColor('#0f172a'); // slate-900

        const lines = markdownResume.split('\n');
        lines.forEach(line => {
          const trimmed = line.trim();
          if (trimmed.startsWith('# ')) {
            const content = trimmed.substring(2);
            doc.fontSize(22).font('Helvetica-Bold').fillColor('#1e1b4b').text(content, { align: 'center' });
            doc.moveDown(0.4);
          } else if (trimmed.startsWith('## ')) {
            const content = trimmed.substring(3);
            doc.fontSize(12).font('Helvetica-Bold').fillColor('#4338ca').text(content.toUpperCase());
            // Draw neat line divisor below heading
            doc.moveTo(50, doc.y).lineTo(560, doc.y).strokeColor('#e2e8f0').lineWidth(1).stroke();
            doc.moveDown(0.4);
          } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            const content = trimmed.substring(2);
            doc.fontSize(9.5).font('Helvetica').fillColor('#334155').text('•  ' + content, { indent: 15 });
            doc.moveDown(0.25);
          } else if (trimmed !== '') {
            doc.fontSize(9.5).font('Helvetica').fillColor('#334155').text(trimmed);
            doc.moveDown(0.35);
          }
        });

        doc.end();
      } catch (pdfErr) {
        reject(pdfErr);
      }
    });

    return res.json({
      success: true,
      markdownResume,
      pdfBase64: pdfBuffer.toString('base64')
    });

  } catch (error) {
    return respondWithAiError(res, error, "generateResume");
  }
};

// ==========================================
// SECTION 7: AI CHATBOT CONTROLLER
// ==========================================
export const handleChat = async (req, res) => {
  try {
    const { message, history } = req.body || {};

    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ success: false, message: "Message is required" });
    }

    if (history != null && !Array.isArray(history)) {
      return res.status(400).json({ success: false, message: "Chat history must be an array." });
    }
    if (!await consumeAiUsage(req, res)) return;

    const chatHistory = (history || [])
      .filter((entry) =>
        entry &&
        ['user', 'assistant'].includes(entry.role) &&
        typeof entry.content === 'string'
      )
      .slice(-10)
      .map(({ role, content }) => ({ role, content }));
    const messages = [
      { 
        role: "system", 
        content: `You are Nexora AI's premium 24/7 AI Architect and Coding Assistant. 
You provide clear, accurate, and comprehensive help with code development, API design, system architecture, database modeling, tech stack optimization, and deployment scripts.
Support full Markdown formatting, code blocks, structured lists, and step-by-step guides. Keep your tone supportive, smart, and futuristic.`
      },
      ...chatHistory,
      { role: "user", content: message }
    ];

    const response = await createChatCompletion({
      model: chatModel,
      messages: messages,
      temperature: 0.5
    });

    const responseText = response.choices[0].message.content;

    return res.json({
      success: true,
      response: responseText
    });
  } catch (error) {
    return respondWithAiError(res, error, "handleChat");
  }
};
