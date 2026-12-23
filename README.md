# SkillBridge

SkillBridge is a learning platform where a student signs up, uploads a resume, takes a pretest, gets a personalised course path, completes courses step by step, passes an AI proctored interview, and earns a certificate.

The backend is written in **Java** with no external libraries, and the frontend is plain HTML, CSS and JavaScript.

## Features

- **Accounts:** sign up and log in with email and password. Passwords are hashed with PBKDF2 and sessions use tokens.
- **Resume analysis:** upload a PDF, DOCX or TXT resume (or paste the text). The server detects about 25 known skills. Only the detected skills are stored, never the resume itself.
- **Goal and pretest:** the student picks a target role (Web Developer, Software Developer, Data Scientist, Data Analyst, AI/ML Engineer, UI/UX Designer) and takes a pretest of up to 15 questions. Each area is scored Beginner, Intermediate or Advanced.
- **Personalised course path:** courses are ordered by the student's level and goal, marked Start here, Recommended, Take later, Optional revision or Likely skip, with a reason. Missing skills for the goal are listed.
- **Course categories:** Programming, Web Development, AI & Machine Learning, Data Science and UI/UX Design, with search and filters.
- **Sequential learning flow:** modules (lessons and a module quiz), then a final quiz, then the AI interview, then the certificate. The rules are enforced on the server.
- **AI proctored interview:** camera and microphone check, full screen, 5 spoken questions of 90 seconds each. Warnings for tab switching, leaving full screen, copy/paste and (in Chrome) no face or more than one face. Three warnings stop the interview.
- **My Answers:** after completing a course, students can revisit their quiz and interview questions and answers.
- **Certificates:** issued only after the interview is passed, with a barcode.
- **Dark and light mode:** a toggle in the navbar, remembered in the browser.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript |
| Backend | Java 17+ using only the JDK |
| API | REST-style JSON endpoints under `/api` |
| Data | JSON files in `java-backend/data/` |
| Resume reading | pdf.js and mammoth.js, loaded from a CDN in the browser |
| Interview AI | Claude API if `ANTHROPIC_API_KEY` is set, otherwise a built-in fallback |

## Getting started

Requirements: JDK 17 or newer (`javac -version` to check).

~~~bash
git clone https://github.com/avanichihu/SkillBridge.git
cd SkillBridge
javac -encoding utf-8 -d out java-backend/*.java
java -cp out Main
~~~

Run both commands from the project folder, not from inside `java-backend`. Then open http://localhost:3000. To use another port: `PORT=5000 java -cp out Main`.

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

## Adding a course

1. Add the course to `java-backend/data/courses.json` with a category (`programming`, `web`, `ai`, `data` or `design`).
2. Create `java-backend/data/courses/<course-id>.json` with `settings`, `modules` (each with `lessons` and a `quiz`) and a `finalBank` of EASY, MEDIUM and HARD questions. Copy `java.json` as a template.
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

- `java-backend/data/users_java.json` and `java-backend/data/sessions_java.json` hold accounts and login tokens. They are listed in `.gitignore`, so keep them out of Git.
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

Avani Jain, Ganavi KT, Manaswi Srivastava and Shalini B.

## License

For educational use.
