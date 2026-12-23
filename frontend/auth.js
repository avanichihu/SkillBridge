// SkillBridge login state, page guard and navbar changes.
(function () {
    var page = location.pathname.split("/").pop() || "index.html";
    var token = localStorage.getItem("skillbridgeToken");
    var user = null;
    try { user = JSON.parse(localStorage.getItem("skillbridgeUser") || "null"); } catch (e) {}
    var guarded = ["dashboard.html", "learning.html", "quiz.html", "profile.html", "interview.html", "certificate.html", "onboarding.html", "answers.html"];

    if (guarded.indexOf(page) > -1) {
        if (!token) { location.replace("login.html?next=" + encodeURIComponent(page + location.search)); return; }
        if (user && !user.onboarded && page !== "onboarding.html") { location.replace("onboarding.html"); return; }
    }

    window.SBAuth = {
        token: function () { return token; },
        user: function () { return user; },
        set: function (t, u) {
            localStorage.setItem("skillbridgeToken", t);
            localStorage.setItem("skillbridgeUser", JSON.stringify(u));
        },
        logout: function () {
            localStorage.removeItem("skillbridgeToken");
            localStorage.removeItem("skillbridgeUser");
            location.href = "login.html";
        },
        api: function (url, method, data) {
            var opts = { method: method || "GET", headers: { "Content-Type": "application/json" } };
            if (token) opts.headers.Authorization = "Bearer " + token;
            if (data) opts.body = JSON.stringify(data);
            return fetch(url, opts).then(function (r) {
                return r.json().then(function (j) {
                    if (r.status === 401 && token) { window.SBAuth.logout(); }
                    if (!r.ok) throw new Error(j.error || "Something went wrong");
                    return j;
                });
            });
        }
    };

    document.addEventListener("DOMContentLoaded", function () {
        var btn = document.querySelector(".navbar .login-btn");
        if (!btn) return;
        if (!token) {
            if (btn.textContent.trim() === "Login") btn.setAttribute("href", "login.html");
            return;
        }
        if (btn.textContent.trim() === "Login") { btn.textContent = "Dashboard"; btn.setAttribute("href", "dashboard.html"); }

        var out = document.createElement("a");
        out.href = "#";
        out.className = "logout-link";
        out.textContent = "Logout";
        out.addEventListener("click", function (e) { e.preventDefault(); window.SBAuth.logout(); });
        if (!window.SB) btn.insertAdjacentElement("afterend", out);

        var links = document.querySelector(".navbar .nav-links");
        if (links && !links.querySelector('a[href="answers.html"]')) {
            var item = document.createElement("li");
            item.innerHTML = '<a href="answers.html">My Answers</a>';
            links.appendChild(item);
        }
        if (links && !links.querySelector('a[href="onboarding.html"]')) {
            var li = document.createElement("li");
            li.innerHTML = '<a href="onboarding.html">My Path</a>';
            links.appendChild(li);
        }
    });
})();
