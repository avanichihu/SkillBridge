# SkillBridge

SkillBridge is a learning platform where a student signs up, uploads a resume, takes a pretest, gets a personalised course path, completes courses step by step, passes an AI proctored interview, and earns a certificate.

It runs on plain Node.js with **no dependencies** (no Express, no `npm install`) and a plain HTML, CSS and JavaScript frontend.

## Features

- **Accounts:** sign up and log in with email and password. Passwords are hashed with scrypt and sessions use tokens.
- **Resume analysis:** upload a PDF, DOCX or TXT resume (or paste the text). The server detects about 25 known skills. Only the detected skills are stored, never the resume itself.
- **Goal and pretest:** the student picks a target role (Web Developer, Software Developer, Data Scientist, Data Analyst, AI/ML Engineer, UI/UX Designer) and takes a pretest of up to 15 questions. Each area is scored Beginner, Intermediate or Advanced.
- **Personalised course path:** courses are ordered by the student's level and goal, marked Start here, Recommended, Take later, Optional revision or Likely skip, with a reason. Missing skills for the goal are listed.
- **Course categories:** Programming, Web Development, AI & Machine Learning, Data Science and UI/UX Design, with search and filters.
- **Sequential learning flow:** modules (lessons and a module quiz), then a final quiz, then the AI interview, then the certificate. The rules are enforced on the server.
- **AI proctored interview:** camera and microphone check, full screen, 5 spoken questions of 90 seconds each. Warnings for tab switching, leaving full screen, copy/paste and (in Chrome) no face or more than one face. Three warnings stop the interview.
- **Certificates:** issued only after the interview is passed, with a barcode.
- **Dark and light mode:** a toggle in the navbar, remembered in the browser.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript |
| Backend | Node.js 18+ using only built-in modules |
| API | REST-style JSON endpoints under `/api` |
| Data | JSON files in `backend/data/` |
| Resume reading | pdf.js and mammoth.js, loaded from a CDN in the browser |
| Interview AI | Claude API (optional), with a built-in fallback |

## Getting started

Requirements: Node.js 18 or newer (`node -v` to check).

~~~bash
git clone https://github.com/avanichihu/SkillBridge.git
cd SkillBridge
npm start
~~~

Open http://localhost:3000. To use another port: `PORT=5000 npm start`.

Quick check: http://localhost:3000/api/health should return `{"status":"ok"}`.

If you see `EADDRINUSE`, an old server is still running. Stop it with `lsof -ti:3000 | xargs kill`, then run `npm start` again.

### Optional: Claude-powered interview

Set your API key before starting the server. Claude then writes the interview questions and grades the answers. Without it, a built-in question set and keyword scorer are used, which is much weaker.

~~~bash
export ANTHROPIC_API_KEY=your_key_here
npm start
~~~

The key stays on the server. Never put it in a file in this folder.

## How a student uses it

1. Open the site, click **Login**, then **Create account**.
2. Upload a resume (or paste the text) and review the detected skills.
3. Choose the role you want to become.
4. Take the pretest and see your levels and recommended courses.
5. Enroll in a course and complete each module: lessons, then the module quiz.
6. Pass the final quiz.
7. Take the AI proctored interview (use Chrome or Edge on `localhost` or HTTPS).
8. Download the certificate.

## Course flow rules

Defaults live in each course's `settings`:

| Rule | Value |
|---|---|
| Module quiz pass mark | 60% |
| Final quiz pass mark | 60% |
| Final quiz | 5 questions each at EASY, MEDIUM and HARD level |
| Interview pass mark | 60% |
| Maximum attempts | 5, with a 10 minute wait between attempts |

## Project structure

~~~
backend/
  server.js            HTTP server and routing
  auth.js              sessions shared by every API
  onboarding.js        signup/login, resume skills, pretest, recommendations
  progress.js          sequential flow rules (modules, quizzes, final, interview)
  progressApi.js       HTTP routes for the flow
  curriculum.js        loads course structure
  certificates.js      certificate rules
  certificatesApi.js   certificate routes
  barcode.js           certificate barcode
  data/
    courses.json       course catalogue
    curriculum.json    python curriculum
    courses/           one file per course (web, java, ml, data, uiux)
    onboarding.json    skills list, goals, pretest question bank
  test/                automated tests
frontend/              HTML pages, scripts and styles
dev-tools/             helper scripts for checking courses and testing
~~~

## Adding a course

1. Add the course to `backend/data/courses.json` with a category (`programming`, `web`, `ai`, `data` or `design`).
2. Create `backend/data/courses/<course-id>.json` with `settings`, `modules` (each with `lessons` and a `quiz`) and a `finalBank` of EASY, MEDIUM and HARD questions. Copy `java.json` as a template.
3. Restart the server.

A course without a curriculum file cannot be enrolled in.

## API overview

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Server check |
| `POST /api/auth/register`, `POST /api/auth/login` | Create account, log in |
| `GET /api/me` | Current user |
| `POST /api/onboarding/resume` | Detect skills from resume text |
| `GET /api/onboarding/goals`, `POST /api/onboarding/goal` | Target roles |
| `GET /api/onboarding/pretest`, `POST /api/onboarding/pretest` | Get and submit the pretest |
| `GET /api/onboarding/recommendations` | Course path |
| `GET /api/curriculum/:courseId` | Course outline |
| `POST /api/courses/:id/enroll` | Enroll |
| `/api/interview/...` | Interview questions and scoring |

Protected endpoints need the header `Authorization: Bearer <token>`.

## Privacy and security notes

- `backend/data/users.json` and `backend/data/students.json` hold accounts and login tokens. They are listed in `.gitignore`, so keep them out of Git.
- Resume files are read in the browser, and only the detected skill names are saved.
- Interview video is not recorded or uploaded. Only answer text and the warning count go to the server.
- Browser proctoring discourages cheating but cannot fully prevent it.

## Known limitations

- Data is stored in JSON files, which suits a student project but not many users.
- Some older pages still keep progress in the browser's localStorage.
- There is no HTTPS, rate limiting or password reset.
- Skill detection is keyword based, so skills outside the list in `onboarding.json` are not found.
- Camera, microphone, speech-to-text and face detection work best in Chrome or Edge.

## Roadmap

- Store all progress per account on the server
- Replace JSON files with a database
- Larger question banks and more lessons per course
- Password reset and email verification

## Team

Avani Jain, Ganavi KT, Manswi and Shalini.

## License

For educational use.
