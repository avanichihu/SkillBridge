// Shows the student's personalised learning path at the top of the dashboard.
(function () {
    var A = window.SBAuth;
    if (!A || !A.token()) return;
    var LABEL = { recommended: "Recommended", later: "Take later", optional: "Optional revision", skip: "Likely skip" };

    function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }

    function render(r) {
        var host = document.querySelector("header");
        if (!host) return;
        var box = document.createElement("section");
        box.className = "path-section";
        var html = "";

        if (!r.recommendations || !r.recommendations.length) {
            html = '<div class="path-head"><h2>Your Learning Path</h2></div>' +
                '<p>You have not built your path yet. Upload your resume and take the pretest to get courses made for you.</p>' +
                '<a class="quiz-primary-btn path-btn" href="onboarding.html">Build my path</a>';
        } else {
            var recs = r.recommendations;
            var next = recs.filter(function (c) { return c.startHere; })[0] ||
                       recs.filter(function (c) { return c.status === "recommended"; })[0];
            var cats = Object.keys(r.levels || {});

            html += '<div class="path-head"><div><h2>Your Learning Path</h2><p>Goal: <strong>' + esc(r.goal || "Not set") +
                '</strong></p></div><a class="quiz-secondary-btn path-btn" href="onboarding.html">View full report</a></div>';

            if (next) {
                html += '<div class="path-next"><div><span class="path-tag">Your next step</span><h3>' + esc(next.title) +
                    '</h3><p>' + esc(next.level) + " · " + esc(next.duration) + '</p><p>' + esc(next.reason) + '</p></div>' +
                    '<a class="quiz-primary-btn path-btn" href="course-details.html?course=' + encodeURIComponent(next.id) + '">Open course →</a></div>';
            }

            if (cats.length) {
                html += '<div class="path-levels">' + cats.map(function (c) {
                    return '<div class="path-level"><span>' + esc(r.categories[c]) + '</span><strong>' + esc(r.levels[c]) + '</strong>' +
                        '<div class="ob-bar"><div style="width:' + (r.scores[c] || 0) + '%"></div></div></div>';
                }).join("") + '</div>';
            }

            html += '<h3>Courses in order</h3><ol class="path-steps">' + recs.map(function (c) {
                return '<li class="path-step ' + esc(c.status) + '"><div><span class="ob-badge ' + esc(c.status) + '">' +
                    (c.startHere ? "Start here" : LABEL[c.status] || c.status) + '</span><h4>' + esc(c.title) +
                    '</h4><p>' + esc(c.level) + " · " + esc(c.duration) + " — " + esc(c.reason) + '</p></div>' +
                    '<a class="quiz-secondary-btn path-btn" href="course-details.html?course=' + encodeURIComponent(c.id) + '">Open</a></li>';
            }).join("") + '</ol>';

            if (r.gaps && r.gaps.length) {
                html += '<h3>Skills to build for your goal</h3><div class="ob-chips">' +
                    r.gaps.map(function (g) { return '<span class="ob-chip gap">' + esc(g) + '</span>'; }).join("") + '</div>';
            }
        }
        box.innerHTML = html;
        host.insertAdjacentElement("afterend", box);
    }

    if (!document.querySelector('link[href^="onboarding.css"]')) {
        var l = document.createElement("link");
        l.rel = "stylesheet";
        l.href = "onboarding.css?v=2";
        document.head.appendChild(l);
    }

    document.addEventListener("DOMContentLoaded", function () {
        A.api("/api/onboarding/recommendations").then(render).catch(function () {});
    });
})();
