<div align="center">

# 🎓 SkillBridge

**Learn the right course, prove you learned it, and earn a certificate anyone can check.**

Java backend · HTML, CSS and JavaScript frontend · No external Java libraries

[Screenshots](#-screenshots) · [Quick start](#-quick-start) · [Features](#-features) · [Team](#-team)

</div>

## 💡 Why SkillBridge?

Students often don't know which course to take next, and finishing videos doesn't show that they understood them. SkillBridge builds a course path from your resume and a pretest, unlocks lessons step by step, and issues a certificate only after quizzes and a proctored interview.

## 🧭 How it works

```mermaid
flowchart LR
    A[Upload resume] --> B[Choose a goal] --> C[Pretest] --> D[Course path]
    D --> E[Modules and quizzes] --> F[Final quiz] --> G[AI interview] --> H[Certificate]
```

## 📸 Screenshots

| Home | Courses |
|---|---|
| ![Home page](docs/screenshots/home.png) | ![Course catalogue](docs/screenshots/courses.png) |
| **Personalised path** | **My Answers** |
| ![Learning path](docs/screenshots/path.png) | ![Saved answers](docs/screenshots/answers.png) |
| **Certificate** | **Instructor Dashboard** |
| ![Certificate](docs/screenshots/certificate.png) | ![Instructor dashboard](docs/screenshots/instructor.png) |

## ✨ Features

**For students**
- 📄 Resume skill detection (PDF, DOCX or TXT). Only the skill names are saved.
- 🎯 A goal, a pretest and a course path that explains each recommendation.
- 🔒 Step-by-step learning, with the order enforced by the server.
- 🎤 AI proctored interview with camera, microphone and tab-switch warnings.
- 🏅 Certificate with a barcode and a verification page.
- 📝 My Answers, to revise questions after completing a course.
- 🌙 Dark and light mode.

**For instructors**
- 📊 A dashboard of each registered student's real progress, open only to listed emails.

## 🛠 Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript |
| Backend | Java 17+ using only the JDK |
| API | Gemini api key,REST-style JSON endpoints under `/api` |
| Data | JSON files in `java-backend/data/` |
| Resume reading | pdf.js and mammoth.js, loaded from a CDN in the browser |
| Interview AI | Claude API if `ANTHROPIC_API_KEY` is set, otherwise a built-in fallback |

## 🚀 Quick start

You need JDK 17 or newer (`javac -version` to check).

```bash
git clone https://github.com/avanichihu/SkillBridge.git
cd SkillBridge
javac -encoding utf-8 -d out java-backend/*.java
java -cp out Main
```

Open http://localhost:3000, click **Login**, then **Create account**. Use Chrome or Edge for the interview.

**Instructor access:** register an account, then run this with its email:

```bash
echo "teacher@example.com" > java-backend/data/instructors.txt
```

## 📚 More details

<details>
<summary><b>Course flow rules</b></summary>

Defaults live in each course's `settings`:

| Rule | Value |
|---|---|
| Module quiz pass mark | 60% |
| Final quiz pass mark | 60% |
| Final quiz | 5 questions each at EASY, MEDIUM and HARD level |
| Interview pass mark | 60% |
| Maximum attempts | 5, with a 10 minute wait between attempts |

</details>

<details>
<summary><b>Project structure</b></summary>

~~~
java-backend/
  Main.java               HTTP server and routing
  AuthService.java        accounts, passwords, sessions
  OnboardingService.java  resume skills, pretest, recommendations
  Flow.java               course flow rules and saved answers
  Interview.java          proctored interview and scoring
  Certificates.java       certificates and barcode
  Store.java, Json.java   JSON file storage
  data/                   courses, questions and saved accounts
frontend/                 HTML pages, scripts and styles
~~~

</details>

<details>
<summary><b>Adding a course</b></summary>

1. Add the course to `java-backend/data/courses.json` with a category (`programming`, `web`, `ai`, `data` or `design`).
2. Create `java-backend/data/courses/<course-id>.json` with `settings`, `modules` (each with `lessons` and a `quiz`) and a `finalBank` of EASY, MEDIUM and HARD questions. Copy `java.json` as a template.
3. Restart the server.

A course without a curriculum file cannot be enrolled in.

</details>

<details>
<summary><b>API overview</b></summary>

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
| `GET /api/me/answers` | Saved answers of completed courses |
| `GET /api/verify/:code` | Public certificate check |
| `GET /api/instructor/overview` | Student progress (instructor only) |

Protected endpoints need the header `Authorization: Bearer <token>`.

</details>

<details>
<summary><b>Privacy and security</b></summary>

- `java-backend/data/users_java.json` and `java-backend/data/sessions_java.json` hold accounts and login tokens. They are listed in `.gitignore`, so keep them out of Git.
- Resume files are read in the browser, and only the detected skill names are saved.
- Interview video is not recorded or uploaded. Only answer text and the warning count go to the server.
- Browser proctoring discourages cheating but cannot fully prevent it.

</details>

## ⚠️ Known limitations

- Data is stored in JSON files, which suits a student project but not many users.
- Some older pages still keep progress in the browser.
- There is no HTTPS, rate limiting or password reset.
- The certificate barcode points to the computer running the server, so it won't open on a phone.

## 🔭 Roadmap

- Replace JSON files with a database
- Put the site online
- Add password reset and email verification
- Add more questions and lessons

## 👥 Team

Avani Jain, Ganavi KT, Manaswi Srivastava and Shalini B.

## 📄 License

For educational use.
