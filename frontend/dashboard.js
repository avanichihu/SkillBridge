// My Learning dashboard, driven by the server. Needs api.js.
(async function () {
    if (!SB.requireLogin()) return;
    var enc = encodeURIComponent;
    var grid = document.getElementById("myCoursesGrid");
    var empty = document.getElementById("emptyState");
    var ids = [];
    try { ids = Object.keys(await SB.api("/api/courses")); } catch (e) {}

    var all = await Promise.all(ids.map(function (id) {
        return Promise.all([SB.api("/api/courses/" + enc(id)), SB.api("/api/courses/" + enc(id) + "/progress")])
            .then(function (r) { return { id: id, info: r[0], p: r[1] }; })
            .catch(function () { return null; });
    }));
    var mine = all.filter(function (x) { return x && x.p && x.p.enrolled; });

    var total = 0, done = 0;
    grid.innerHTML = "";
    empty.style.display = mine.length ? "none" : "block";

    mine.forEach(function (c) {
        var p = c.p, pct = Number(p.percent) || 0, base = "?course=" + enc(c.id);
        var certReady = p.certificate && p.certificate.status !== "LOCKED";
        total += pct; if (certReady) done++;

        var card = document.createElement("div");
        card.className = "my-course-card";
        card.innerHTML =
            '<span class="my-course-label">📚 Enrolled Course</span><h3></h3><p></p>' +
            '<div class="my-progress-info"><span>Course Progress</span><span></span></div>' +
            '<div class="my-progress-bar"><div class="my-progress-fill"></div></div>';
        card.querySelector("h3").textContent = c.info.title;
        card.querySelector("p").textContent = p.nextStep || "Continue learning.";
        card.querySelector(".my-progress-info span:last-child").textContent = pct + "%";
        card.querySelector(".my-progress-fill").style.width = Math.max(0, Math.min(100, pct)) + "%";

        function btn(cls, text, href) {
            var b = document.createElement("button");
            b.className = cls; b.textContent = text;
            b.onclick = function () { location.href = href; };
            card.appendChild(b);
        }
        btn("continue-btn", certReady ? "Review course" : "Continue Learning →", "learning.html" + base);
        if (certReady) btn("certificate-btn", "🏆 Get Certificate", "certificate.html" + base);
        else if (p.interview && p.interview.status === "UNLOCKED") btn("certificate-btn", "🎤 Take AI Interview", "interview.html" + base);
        else if (p.finalQuiz && p.finalQuiz.status !== "LOCKED" && !p.finalQuiz.passed) btn("certificate-btn", "📝 Take Final Quiz", "quiz.html" + base + "&final=1");
        grid.appendChild(card);
    });

    document.getElementById("totalCourses").textContent = mine.length;
    document.getElementById("averageProgress").textContent = (mine.length ? Math.round(total / mine.length) : 0) + "%";
    document.getElementById("completedCourses").textContent = done;
})();
