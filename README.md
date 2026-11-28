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

Profile and enrollments are saved in `backend/data/db.json`.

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
