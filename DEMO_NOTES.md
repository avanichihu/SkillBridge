# Demo and code notes

## 3 minute demo
1. (20 s) Problem: students don't know which course to take or whether they really learned it.
2. (30 s) Create an account and upload a resume. Show the detected skills.
3. (30 s) Pick a goal and show the pretest and course path. Do the pretest beforehand if time is short.
4. (30 s) Open a course and show that the next module stays locked until you pass the quiz.
5. (40 s) On an account that already completed a course, show My Answers and the certificate.
6. (20 s) Log in as instructor and show the dashboard.
7. (10 s) Close: Java backend, no external libraries.

## The code
- Main.java starts the web server, sends each request to the right class and serves the pages.
- AuthService.java registers and logs in users. Passwords are stored as salted PBKDF2 hashes, never as plain text.
- OnboardingService.java finds skills in the resume, scores the pretest and recommends courses.
- Flow.java enforces the order: modules, final quiz, interview, certificate.
- Interview.java asks the questions and scores the answers.
- Certificates.java creates the certificate code and draws the barcode.

## Likely questions
- Why check rules on the server? Anyone can change JavaScript in the browser, but not the Java code on the server.
- Where is data stored? In JSON files in java-backend/data. A database would be the next step.
- How are quiz answers protected? Correct answers are only sent after the quiz is submitted.
- Can proctoring be cheated? It discourages cheating but cannot fully prevent it.
