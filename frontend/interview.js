// SkillBridge AI interview: camera + microphone, spoken questions, integrity monitoring.
const $ = (id) => document.getElementById(id);
const courseId = new URLSearchParams(location.search).get("course");
const ANSWER_SECONDS = 90;
let stream, audioCtx, analyser, meterTimer;
let session, qIndex = 0, answers = [], violations = [], ended = false;
let timerId, faceTimer, recognition, listening = false, faceMisses = 0, lastFlag = {};

// ---- setup: the final quiz must be passed ----
(async function init() {
    if (!SB.requireLogin()) return;
    const enc = encodeURIComponent;
    if (!courseId) return block("Open the interview from My Learning.");
    try {
        const p = await SB.api("/api/courses/" + enc(courseId) + "/progress");
        if (!p.enrolled) return block("You are not enrolled in this course.");
        if (p.interview.status === "LOCKED") return block("The interview is locked. " + (p.nextStep || "Pass the final quiz first."));
        if (p.interview.status === "COMPLETED") return block("You already passed the interview. Open your certificate from My Learning.");
        const info = await SB.api("/api/courses/" + enc(courseId));
        $("interviewCourse").textContent = "Course: " + info.title;
    } catch (e) { return block(e.message); }
    $("ivConsent").disabled = false;
    $("ivConsent").addEventListener("change", (e) => ($("ivCheckBtn").disabled = !e.target.checked));
})();

function block(msg) {
    $("ivIntroMsg").textContent = msg;
    $("ivConsent").disabled = true;
}

function show(id) {
    ["ivIntro", "ivCheck", "ivLive", "ivResult"].forEach((s) => ($(s).style.display = s === id ? "block" : "none"));
}

// ---- device check ----
async function ivCheckDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return ($("ivIntroMsg").textContent = "This browser cannot use the camera. Open the site at http://localhost:3000 in Chrome or Edge.");
    }
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    } catch (e) {
        return ($("ivIntroMsg").textContent = "Camera and microphone access is required. Allow both in the browser address bar and try again.");
    }
    show("ivCheck");
    $("ivPreview").srcObject = stream;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    audioCtx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    meterTimer = setInterval(() => {
        analyser.getByteTimeDomainData(buf);
        let peak = 0;
        buf.forEach((v) => (peak = Math.max(peak, Math.abs(v - 128))));
        $("ivMeterFill").style.width = Math.min(100, peak * 2.5) + "%";
    }, 100);
    $("ivCheckMsg").textContent = "";
}

// ---- start ----
async function ivStart() {
    $("ivStartBtn").disabled = true;
    try {
        session = await SB.api("/api/interview/questions/" + encodeURIComponent(courseId));
    } catch (e) {
        $("ivStartBtn").disabled = false;
        return ($("ivCheckMsg").textContent = "Could not load questions. Run the site with npm start. " + (e.message || ""));
    }
    clearInterval(meterTimer);
    try { await document.documentElement.requestFullscreen(); } catch (e) { /* proctoring will warn */ }
    show("ivLive");
    $("ivSelf").srcObject = stream;
    startMonitoring();
    showQuestion();
}

// ---- questions ----
function showQuestion() {
    const q = session.questions[qIndex];
    $("ivCounter").textContent = "Question " + (qIndex + 1) + " of " + session.questions.length;
    $("ivProgress").style.width = (qIndex / session.questions.length) * 100 + "%";
    $("ivQuestion").textContent = q.text;
    $("ivAnswer").value = "";
    $("ivNextBtn").textContent = qIndex === session.questions.length - 1 ? "Finish interview" : "Next question →";
    ivSpeak();
    startTimer();
    startListening();
}

function ivSpeak() {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance($("ivQuestion").textContent);
    u.lang = "en-IN";
    speechSynthesis.speak(u);
}

function startTimer() {
    clearInterval(timerId);
    let left = ANSWER_SECONDS;
    const draw = () => ($("ivTimer").textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"));
    draw();
    timerId = setInterval(() => {
        left--;
        draw();
        if (left <= 0) ivNext();
    }, 1000);
}

function startListening() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return ($("ivMicState").textContent = "(speech to text is not supported here, type your answer)");
    stopListening();
    recognition = new SR();
    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) $("ivAnswer").value += (($("ivAnswer").value ? " " : "") + e.results[i][0].transcript.trim());
        }
    };
    recognition.onend = () => { if (listening && !ended) try { recognition.start(); } catch (e) {} };
    listening = true;
    try { recognition.start(); $("ivMicState").textContent = "(listening)"; } catch (e) {}
}

function stopListening() {
    listening = false;
    if (recognition) { try { recognition.stop(); } catch (e) {} }
    $("ivMicState").textContent = "";
}

function ivNext() {
    if (ended) return;
    clearInterval(timerId);
    stopListening();
    answers.push({ id: session.questions[qIndex].id, text: $("ivAnswer").value.trim() });
    qIndex++;
    if (qIndex >= session.questions.length) return finish(false);
    showQuestion();
}

// ---- proctoring ----
function flag(type, message) {
    if (ended) return;
    const now = Date.now();
    if (lastFlag[type] && now - lastFlag[type] < 5000) return; // one warning per cause per 5 s
    lastFlag[type] = now;
    violations.push({ type, at: new Date().toISOString() });
    $("ivWarnings").textContent = "Warnings: " + violations.length + " of " + session.maxViolations;
    $("ivWarnings").classList.add("bad");
    $("ivAlert").textContent = "Warning: " + message;
    if (violations.length >= session.maxViolations) finish(true);
}

function startMonitoring() {
    document.addEventListener("visibilitychange", () => document.hidden && flag("tab", "you left the interview tab."));
    window.addEventListener("blur", () => flag("blur", "the interview window lost focus."));
    document.addEventListener("fullscreenchange", () => {
        if (!document.fullscreenElement && !ended) {
            flag("fullscreen", "full screen was closed. Return to full screen.");
            document.documentElement.requestFullscreen().catch(() => {});
        }
    });
    ["copy", "paste", "cut", "contextmenu"].forEach((ev) => document.addEventListener(ev, (e) => { if (!ended) { e.preventDefault(); flag(ev, "copy, paste and right-click are blocked."); } }));
    stream.getTracks().forEach((t) => t.addEventListener("ended", () => flag("device", "camera or microphone was turned off.")));

    startFaceCheck();
}

// ---- finish ----
async function finish(terminated) {
    if (ended) return;
    ended = true;
    clearInterval(timerId); clearInterval(faceTimer);
    stopListening();
    if (window.speechSynthesis) speechSynthesis.cancel();
    stream.getTracks().forEach((t) => t.stop());
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    show("ivResult");
    $("ivResultTitle").textContent = "Checking your answers...";
    if (terminated && qIndex < session.questions.length) answers.push({ id: session.questions[qIndex].id, text: $("ivAnswer").value.trim() });
    try {
        const res = await SB.api("/api/interview/submit", { method: "POST", body: { sessionId: session.sessionId, answers, violations, terminated } });
        $("ivScore").textContent = res.score + "%";
        $("ivResultIcon").textContent = res.passed ? "🏆" : "💪";
        $("ivResultTitle").textContent = res.passed ? "Interview passed" : "Interview not passed";
        $("ivResultText").textContent = res.passed ? "Your certificate is ready." : res.reason;
        $("ivFeedback").textContent = res.feedback || (res.usedAI ? "" : "Scored with the built-in checker. Set ANTHROPIC_API_KEY on the server for AI feedback.");
        if (res.passed) { $("ivCertBtn").href = "certificate.html?course=" + encodeURIComponent(courseId); $("ivCertBtn").style.display = "inline-block"; }
        else $("ivRetryBtn").style.display = "inline-block";
    } catch (e) {
        $("ivResultTitle").textContent = "Could not submit";
        $("ivResultText").textContent = "Check that the server is running and reload. " + (e.message || "");
    }
}


// ---- face check: built-in detector, else MediaPipe from a CDN, else a simple camera-covered check ----
const MP_VER = "0.10.14";
const MP_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" + MP_VER;
const MP_MODEL = "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

function startFaceCheck() {
    const chip = $("ivFaceState");
    chip.textContent = "Loading face check...";
    let detect;

    const apply = (n) => {
        chip.classList.toggle("bad", n !== 1);
        if (n === 1) { faceMisses = 0; chip.textContent = "Face detected"; }
        else if (n > 1) { chip.textContent = "More than one face"; flag("multiface", "more than one person is on camera."); }
        else if (++faceMisses >= 3) { chip.textContent = "Face not visible"; flag("noface", "your face is not visible."); }
    };

    const brightness = () => {
        const c = document.createElement("canvas"); c.width = 32; c.height = 24;
        const ctx = c.getContext("2d");
        return async (v) => {
            ctx.drawImage(v, 0, 0, 32, 24);
            const d = ctx.getImageData(0, 0, 32, 24).data;
            let sum = 0;
            for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
            return sum / (d.length / 4) < 12 ? 0 : 1;
        };
    };

    (async () => {
        try {
            if ("FaceDetector" in window) {
                const det = new FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
                detect = async (v) => (await det.detect(v)).length;
            } else {
                const mp = await import(MP_BASE + "/vision_bundle.mjs");
                const vision = await mp.FilesetResolver.forVisionTasks(MP_BASE + "/wasm");
                const make = (delegate) => mp.FaceDetector.createFromOptions(vision, {
                    baseOptions: { modelAssetPath: MP_MODEL, delegate }, runningMode: "VIDEO", minDetectionConfidence: 0.5 });
                let fd;
                try { fd = await make("GPU"); } catch (e) { fd = await make("CPU"); }
                detect = async (v) => fd.detectForVideo(v, performance.now()).detections.length;
            }
        } catch (e) {
            console.warn("Face detector could not load:", e);
            chip.textContent = "Face check could not load (are you online?). Only a covered camera is checked.";
            detect = brightness();
        }
        if (ended) return;
        faceTimer = setInterval(async () => {
            const v = $("ivSelf");
            if (ended || v.readyState < 2) return;
            try { apply(await detect(v)); } catch (e) {}
        }, 1500);
    })();
}
