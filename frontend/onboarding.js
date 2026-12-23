// Onboarding: resume -> goal -> pretest -> recommended courses
(function () {
    var A = window.SBAuth;
    if (!A || !A.token()) return;
    var $ = function (id) { return document.getElementById(id); };
    var STEPS = ["stepResume", "stepGoal", "stepTest", "stepResult"];
    var PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    var PDFWORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    var MAMMOTH = "https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js";
    var goal = null, test = null, qi = 0, answers = {};

    function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }
    function show(step) {
        STEPS.forEach(function (s) { $(s).style.display = s === step ? "block" : "none"; });
        document.querySelectorAll(".ob-dot").forEach(function (d, i) { d.classList.toggle("on", i <= STEPS.indexOf(step)); });
        window.scrollTo(0, 0);
    }
    function loadScript(src) {
        return new Promise(function (ok, fail) {
            var s = document.createElement("script");
            s.src = src; s.onload = ok; s.onerror = function () { fail(new Error("Could not load the file reader. Check your internet or paste the text instead.")); };
            document.head.appendChild(s);
        });
    }

    // ---- 1. resume ----
    function readFile(file) {
        var ext = file.name.split(".").pop().toLowerCase();
        if (ext === "txt") return file.text();
        if (ext === "pdf") {
            return loadScript(PDFJS).then(function () {
                pdfjsLib.GlobalWorkerOptions.workerSrc = PDFWORKER;
                return file.arrayBuffer();
            }).then(function (buf) { return pdfjsLib.getDocument({ data: buf }).promise; })
            .then(function (pdf) {
                var jobs = [];
                for (var i = 1; i <= pdf.numPages; i++) {
                    jobs.push(pdf.getPage(i).then(function (p) { return p.getTextContent(); })
                        .then(function (c) { return c.items.map(function (x) { return x.str; }).join(" "); }));
                }
                return Promise.all(jobs).then(function (t) { return t.join("\n"); });
            });
        }
        if (ext === "docx") {
            return loadScript(MAMMOTH).then(function () { return file.arrayBuffer(); })
                .then(function (buf) { return mammoth.extractRawText({ arrayBuffer: buf }); })
                .then(function (r) { return r.value; });
        }
        return Promise.reject(new Error("Please upload a PDF, DOCX or TXT file."));
    }

    $("resumeFile").addEventListener("change", function () {
        var f = this.files[0];
        if (!f) return;
        $("resumeName").textContent = "Reading " + f.name + "...";
        $("resumeMsg").textContent = "";
        readFile(f).then(function (t) { $("resumeText").value = t.trim(); $("resumeName").textContent = f.name; })
            .catch(function (e) { $("resumeName").textContent = "Choose a PDF, DOCX or TXT file"; $("resumeMsg").textContent = e.message; });
    });

    $("resumeBtn").addEventListener("click", function () {
        $("resumeMsg").textContent = "";
        $("resumeBtn").disabled = true;
        A.api("/api/onboarding/resume", "POST", { text: $("resumeText").value }).then(function (r) {
            var chips = r.skills.length
                ? r.skills.map(function (s) { return '<span class="ob-chip">' + esc(s.name) + "</span>"; }).join("")
                : '<p>No known skills found. That is fine, we will start from the basics for your goal.</p>';
            $("skillChips").innerHTML = chips;
            $("skillsFound").style.display = "block";
        }).catch(function (e) { $("resumeMsg").textContent = e.message; })
          .then(function () { $("resumeBtn").disabled = false; });
    });
    $("toGoalBtn").addEventListener("click", function () { show("stepGoal"); loadGoals(); });

    // ---- 2. goal ----
    function loadGoals() {
        A.api("/api/onboarding/goals").then(function (list) {
            $("goalList").innerHTML = list.map(function (g) {
                return '<button type="button" class="ob-goal" data-id="' + esc(g.id) + '">' + esc(g.title) + "</button>";
            }).join("");
            $("goalList").querySelectorAll(".ob-goal").forEach(function (b) {
                b.addEventListener("click", function () {
                    goal = b.dataset.id;
                    $("goalList").querySelectorAll(".ob-goal").forEach(function (x) { x.classList.toggle("on", x === b); });
                });
            });
        });
    }
    $("goalBtn").addEventListener("click", function () {
        if (!goal) { $("goalMsg").textContent = "Pick the role you want."; return; }
        $("goalMsg").textContent = "";
        A.api("/api/onboarding/goal", "POST", { goal: goal, note: $("goalNote").value })
            .then(function () { return A.api("/api/onboarding/pretest"); })
            .then(function (t) { test = t; qi = 0; answers = {}; show("stepTest"); drawQuestion(); })
            .catch(function (e) { $("goalMsg").textContent = e.message; });
    });

    // ---- 3. pretest ----
    function drawQuestion() {
        var q = test.questions[qi];
        $("ptCounter").textContent = "Question " + (qi + 1) + " of " + test.questions.length;
        $("ptTopic").textContent = q.label;
        $("ptProgress").style.width = (qi / test.questions.length) * 100 + "%";
        $("ptQuestion").textContent = q.q;
        $("ptMsg").textContent = "";
        $("ptNext").textContent = qi === test.questions.length - 1 ? "Finish pretest" : "Next →";
        $("ptOptions").innerHTML = q.options.map(function (o, i) {
            return '<label class="ob-option"><input type="radio" name="opt" value="' + i + '"' + (answers[q.id] === i ? " checked" : "") + "> <span>" + esc(o) + "</span></label>";
        }).join("");
    }
    $("ptNext").addEventListener("click", function () {
        var q = test.questions[qi];
        var picked = document.querySelector('input[name="opt"]:checked');
        if (!picked) { $("ptMsg").textContent = "Choose an answer to continue."; return; }
        answers[q.id] = Number(picked.value);
        if (++qi < test.questions.length) return drawQuestion();
        $("ptNext").disabled = true;
        A.api("/api/onboarding/pretest", "POST", { sessionId: test.sessionId, answers: answers })
            .then(function (r) {
                A.set(A.token(), Object.assign({}, A.user(), { onboarded: true }));
                drawResult(r);
            })
            .catch(function (e) { $("ptMsg").textContent = e.message; })
            .then(function () { $("ptNext").disabled = false; });
    });

    // ---- 4. result ----
    var LABEL = { recommended: "Recommended", later: "Take later", optional: "Optional revision", skip: "Likely skip" };
    function drawResult(r) {
        $("resTitle").textContent = r.goal ? "Your path to becoming a " + r.goal : "Your path";
        var cats = Object.keys(r.levels || {});
        $("levelBars").innerHTML = cats.length ? cats.map(function (c) {
            return '<div class="ob-level"><div class="ob-level-top"><span>' + esc(r.categories[c]) + "</span><strong>" + esc(r.levels[c]) + " (" + r.scores[c] + '%)</strong></div><div class="ob-bar"><div style="width:' + r.scores[c] + '%"></div></div></div>';
        }).join("") : "<p>No pretest results yet.</p>";
        $("gapBox").style.display = r.gaps && r.gaps.length ? "block" : "none";
        $("gapChips").innerHTML = (r.gaps || []).map(function (g) { return '<span class="ob-chip gap">' + esc(g) + "</span>"; }).join("");
        $("recList").innerHTML = (r.recommendations || []).map(function (c, i) {
            return '<div class="ob-rec ' + esc(c.status) + '"><div><span class="ob-badge ' + esc(c.status) + '">' + (c.startHere ? "Start here" : LABEL[c.status]) + "</span>" +
                "<h4>" + esc(c.title) + "</h4><p>" + esc(c.level) + " · " + esc(c.duration) + "</p><p>" + esc(c.reason) + "</p></div>" +
                '<a class="quiz-secondary-btn ob-link" href="course-details.html?course=' + encodeURIComponent(c.id) + '">View course →</a></div>';
        }).join("");
        show("stepResult");
    }
    $("restartBtn").addEventListener("click", function () {
        A.api("/api/onboarding/restart", "POST").then(function () {
            A.set(A.token(), Object.assign({}, A.user(), { onboarded: false }));
            location.reload();
        });
    });

    // ---- start ----
    A.api("/api/me").then(function (me) {
        $("obHello").textContent = "Hi " + me.name + ", let's find the right courses for you.";
        if (me.onboarding && me.onboarding.complete) {
            A.api("/api/onboarding/recommendations").then(drawResult);
        } else if (me.onboarding && me.onboarding.skills) {
            show("stepGoal");
            loadGoals();
        } else {
            show("stepResume");
        }
    }).catch(function () {});
})();
