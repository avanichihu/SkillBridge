# SkillBridge

SkillBridge is an online learning website where students browse courses, enroll, follow lessons, take quizzes, earn certificates and manage a profile. It also has an instructor view.

## Project structure

```
skillbridge/
├── frontend/        HTML pages, style.css, script.js
├── backend/         Node.js server and JSON API
│   ├── server.js
│   └── data/        courses.json, lessons.json, quiz.json, db.json
├── docs/            Project notes and screenshots
├── package.json
└── README.md
```

## Run on localhost

1. Install [Node.js](https://nodejs.org) 18 or newer.
2. In the project folder run:

```
npm start
```

3. Open http://localhost:3000

No `npm install` is needed because the backend has no dependencies. To use another port: `PORT=5000 npm start` (Windows PowerShell: `$env:PORT=5000; npm start`).

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/health | Server check |
| GET | /api/courses, /api/courses/:id | Course data |
| GET | /api/lessons, /api/lessons/:id | Lesson data |
| GET | /api/quiz | Quiz questions |
| GET, PUT | /api/profile | Student profile |
| GET, POST | /api/enrollments | Enrolled courses |
| DELETE | /api/enrollments/:courseId | Remove an enrollment |
| GET | /api/interview/questions/:courseId | Start an interview session |
| POST | /api/interview/submit | Submit answers and warnings |
| GET | /api/interview/status/:courseId | Interview result |

Profile and enrollments are saved in `backend/data/db.json`.

## AI proctored interview

When a course reaches 100%, the dashboard shows **Take AI Interview**. The certificate unlocks only after the interview is passed.

- Camera and microphone turn on; questions are spoken and answers are captured by speech-to-text (Chrome or Edge recommended).
- Proctoring: tab switch, window blur, leaving full screen, copy/paste, camera turned off, and (in Chrome with face detection) no face or more than one face. Three warnings end the interview.
- Video is not recorded or uploaded. Only answer text and the warning count reach the server.
- Pass mark: 60% and at least 4 of 5 questions answered. The result is saved in `backend/data/db.json` and checked by `/api/interview/status/:courseId`.
- For AI-generated questions and grading, set `ANTHROPIC_API_KEY` before `npm start` (optional `INTERVIEW_MODEL`). Without it, a built-in question set and keyword scorer are used.
- Camera and microphone need `http://localhost` or HTTPS.

## Current status

The frontend keeps enrollments, progress and profile in the browser's localStorage, so it works as it was. The API is ready for the next step: replace the localStorage calls in `frontend/script.js` with `fetch()` calls.

## Push to GitHub

```
git init
git add .
git commit -m "Initial commit: SkillBridge"
git branch -M main
git remote add origin https://github.com/<your-username>/skillbridge.git
git push -u origin main
```
