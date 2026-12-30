# Nexora AI

> **Don't just generate code. Generate understanding.**
> Turn ideas into structured engineering plans, interactive workflows, and practical next steps with AI.

**[Launch Nexora AI](https://nexora-ai-alpha-lake.vercel.app/)**

Nexora AI is an all-in-one AI workspace for developers, students, creators, and teams—combining **AI CodeFlow** project planning, a coding chat assistant, resume intelligence and generation, image tools, and AI-assisted blogging in one platform.

---

## Why Nexora AI?

Asking AI for raw code without a plan produces bloated snippets without showing how the system fits together. Nexora AI maps an idea through the full Software Development Life Cycle (SDLC) before you write a single line of code.

```mermaid
flowchart LR
    subgraph Traditional["Traditional AI Prompting"]
        direction LR
        T1(["Idea"]) --> T2["Ask AI for code"] --> T3["Large code dump"] --> T4(["Confusion & broken integration"])
    end

    subgraph Nexora["Nexora AI Approach"]
        direction LR
        N1(["Idea"]) --> N2["SDLC Planning & Architecture"] --> N3["Interactive CodeFlow Map"] --> N4(["Structured Implementation"])
    end

    classDef neutral fill:#f1f5f9,stroke:#64748b,color:#0f172a
    classDef warn fill:#fef2f2,stroke:#ef4444,color:#7f1d1d
    classDef brand fill:#ede9fe,stroke:#7c3aed,color:#1e1b4b,stroke-width:2px
    classDef success fill:#ecfdf5,stroke:#10b981,color:#064e3b,stroke-width:2px

    class T1,T2,T3 neutral
    class T4 warn
    class N1,N2,N3 brand
    class N4 success
```

---

## Flagship Feature: AI CodeFlow

Provide a plain-text project idea (e.g., *"Build a food delivery app with restaurant search, menus, cart, payments, and live tracking"*), and **AI CodeFlow** generates a complete 10-stage engineering blueprint rendered as an interactive **React Flow** canvas—where users can zoom, pan, inspect dependencies, and export the workflow as an image.

```mermaid
flowchart TB
    IDEA(["Project Idea"]) --> S1

    subgraph P1["1. Discovery & Planning"]
        direction LR
        S1["1. Requirements & Roles"] --> S2["2. Milestones & Phases"] --> S3["3. Tech Stack"]
    end

    subgraph P2["2. System & Backend Design"]
        direction LR
        S4["4. System Architecture"] --> S5["5. Database Schema"] --> S6["6. REST APIs"] --> S7["7. Folder Structure"]
    end

    subgraph P3["3. Build, Verify & Ship"]
        direction LR
        S8["8. Dev Roadmap"] --> S9["9. Testing Strategy"] --> S10["10. Deployment Plan"]
    end

    S3 --> S4
    S7 --> S8
    S10 --> CANVAS(["Interactive React Flow Map"])
    CANVAS -. "Refine & Iterate" .-> S1

    classDef startEnd fill:#ede9fe,stroke:#7c3aed,color:#1e1b4b,stroke-width:2px
    classDef plan fill:#eff6ff,stroke:#3b82f6,color:#172554
    classDef design fill:#ecfdf5,stroke:#10b981,color:#064e3b
    classDef ship fill:#fff7ed,stroke:#f97316,color:#7c2d12

    class IDEA,CANVAS startEnd
    class S1,S2,S3 plan
    class S4,S5,S6,S7 design
    class S8,S9,S10 ship
```

### What Each Stage Covers

| Stage | Generated Output |
| :--- | :--- |
| **1. Requirement Analysis** | Project objectives, functional/non-functional specs, user roles, and core modules. |
| **2. Project Planning** | Phased execution order, feature priorities, and module dependencies. |
| **3. Tech Stack** | Context-aware frontend, backend, database, auth, storage, and AI recommendations with rationale. |
| **4. System Design** | High-level client-server communication, external service integrations, and media pipelines. |
| **5. Database Design** | Entities, attributes, primary/foreign keys, relationships, and data dependencies. |
| **6. API Design** | Endpoints, HTTP methods, auth rules, parameters, and expected responses. |
| **7. Folder Structure** | Production-ready `client/` and `server/` directory layout. |
| **8. Dev Roadmap** | Step-by-step build sequence (Auth -> Core UI -> DB -> APIs -> Error Handling). |
| **9. Testing Strategy** | Unit, API, integration, auth, validation, edge-case, and performance checks. |
| **10. Deployment Plan** | Hosting setup, build steps, environment variables, and production verification. |

---

## Workspace Suite

Beyond AI CodeFlow, Nexora AI bundles five creator and developer workflows inside one dark, glassmorphic SaaS dashboard:

```mermaid
flowchart LR
    HUB(["Nexora AI Workspace"])

    HUB --> CHAT["AI Chat Assistant"] --> CHAT_OUT["Debugging, Architecture & Code Help"]
    HUB --> BLOG["AI Blogging Platform"] --> BLOG_OUT["Prompt/Image Draft -> Rich Editor -> Publish & Engage"]
    HUB --> RESUME["Resume Intelligence & Builder"] --> RESUME_OUT["PDF/DOCX ATS Audit OR Structured Resume Export"]
    HUB --> IMG["AI Image Generator"] --> IMG_OUT["Text Prompt -> Preview & History -> Download"]
    HUB --> BGR["AI Background Remover"] --> BGR_OUT["Upload -> Cloud AI Masking -> Transparent PNG"]

    classDef hub fill:#ede9fe,stroke:#7c3aed,color:#1e1b4b,stroke-width:2px
    classDef mod fill:#eff6ff,stroke:#3b82f6,color:#172554
    classDef out fill:#ecfdf5,stroke:#10b981,color:#064e3b

    class HUB hub
    class CHAT,BLOG,RESUME,IMG,BGR mod
    class CHAT_OUT,BLOG_OUT,RESUME_OUT,IMG_OUT,BGR_OUT out
```

| Module | Core Capabilities |
| :--- | :--- |
| **AI Chat Assistant** | Coding help, error analysis, architecture Q&A, Markdown/code rendering, and persistent chat history. |
| **AI Blogging Platform** | Generate posts from text prompts or images, rich text editor, categories, search/filtering, trending feed, likes, comments, and bookmarks. |
| **AI Resume Intelligence** | Upload PDF/DOCX resumes for ATS scoring, missing keyword detection, weakness breakdown, and recruiter-style fixes. |
| **AI Resume Builder** | Turns user details, skills, projects, and experience into ATS-optimized, downloadable resumes. |
| **AI Image & BG Tools** | Text-to-image generation with prompt history, plus one-click background removal with before/after preview and transparent PNG download. |

---

## System & Request Architecture

All protected features route through **Clerk** session verification and a modular **Express** service layer before dispatching requests to PostgreSQL, AI providers, or media services.

```mermaid
flowchart LR
    USER(["User"]) --> FE["React + Vite + Tailwind + Framer Motion + React Flow"]
    FE <--> AUTH["Clerk Auth & Session Guard"]
    FE --> API["Express REST API -> Validation & Controllers"]

    subgraph Services["Backend Services & Integrations"]
        direction TB
        DB[("Neon PostgreSQL")]
        AI["Gemini / OpenAI / OpenRouter"]
        CLOUD["Cloudinary Media"]
        PAY["Razorpay Webhooks (Optional)"]
    end

    API <--> DB
    API <--> AI
    API <--> CLOUD
    API <--> PAY

    classDef user fill:#ede9fe,stroke:#7c3aed,color:#1e1b4b,stroke-width:2px
    classDef app fill:#eff6ff,stroke:#3b82f6,color:#172554
    classDef svc fill:#ecfdf5,stroke:#10b981,color:#064e3b

    class USER user
    class FE,AUTH,API app
    class DB,AI,CLOUD,PAY svc
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React.js, Tailwind CSS, Framer Motion, React Router DOM, React Flow, Axios, Lucide React |
| **Backend** | Node.js, Express.js, REST APIs |
| **Database** | PostgreSQL (NeonDB), JSON local fallback |
| **AI Providers** | Gemini API, OpenAI API, OpenRouter API |
| **Auth, Media & Billing** | Clerk Authentication, Cloudinary, Razorpay (optional) |

---

## API Routes & Project Structure

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `POST` | `/api/generate/workflow` | Generate interactive AI CodeFlow |
| `POST` | `/api/chat` | AI developer chat assistant |
| `POST` | `/api/review-resume` | Analyze & score uploaded resume |
| `POST` | `/api/generate-resume` | Build ATS-friendly resume |
| `POST` | `/api/generate-image` | Text-to-image generation |
| `POST` | `/api/remove-background` | AI background removal |
| `POST` | `/api/blogs` | Create & publish AI-assisted blogs |

```text
NexoraAI/
├── client/
│   ├── public/
│   └── src/ (assets, components, config, pages, utils, App.jsx)
├── server/
│   └── config/, controllers/, data/, middlewares/, routes/, utils/
└── README.md
```

---

## Installation & Setup

### 1. Clone and Install

```bash
git clone <your-repo-url>
cd NexoraAI

# Install frontend & backend dependencies
cd client && npm install
cd ../server && npm install
```

### 2. Configure Environment Variables

**`server/.env`**
```env
PORT=5000
DATABASE_URL=your_neon_database_url
CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key
CLIENT_URL=http://localhost:5173
GEMINI_API_KEY=your_gemini_api_key
# Optional alternatives / payments:
# OPENAI_API_KEY=your_openai_api_key
# OPENROUTER_API_KEY=your_openrouter_api_key
# RAZORPAY_KEY_ID=your_razorpay_key_id
# RAZORPAY_KEY_SECRET=your_razorpay_key_secret
# RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret
```

**`client/.env`**
```env
VITE_API_BASE_URL=http://localhost:5000
VITE_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
```

> Never commit API keys or production credentials. Set `VITE_API_BASE_URL` and `CLIENT_URL` to your deployed origins in production.

### 3. Run Locally

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd server && npm start

# Terminal 2 — Frontend (http://localhost:5173)
cd client && npm run dev
```

---

## Future Roadmap

- **Collaborative CodeFlow:** Real-time multi-user editing and team workspaces.
- **GitHub & Deploy Integration:** Sync workflows with repos and automate production setup.
- **Multimodal Expansion:** AI voice assistant, multi-language roadmaps, AI video tools, and an AI website starter builder.

---

## Author & License

Built by **Manikant Mishra** — Full Stack Developer focused on modern web apps, generative AI, and developer tools.

Developed for educational, experimental, and portfolio purposes. If you find Nexora AI helpful, consider starring the repository.
