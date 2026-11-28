// SkillBridge dark / light theme. Runs in <head> so the saved theme applies before the page paints.
(function () {
    var KEY = "skillbridgeTheme";
    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) {}
    var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    var theme = saved || (prefersDark ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", theme);

    function label(btn, t) {
        btn.textContent = t === "dark" ? "☀️" : "🌙";
        btn.setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode");
        btn.title = t === "dark" ? "Switch to light mode" : "Switch to dark mode";
    }

    document.addEventListener("DOMContentLoaded", function () {
        var nav = document.querySelector(".navbar");
        if (!nav) return;

        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "theme-toggle";
        label(btn, theme);
        btn.addEventListener("click", function () {
            theme = theme === "dark" ? "light" : "dark";
            document.documentElement.setAttribute("data-theme", theme);
            try { localStorage.setItem(KEY, theme); } catch (e) {}
            label(btn, theme);
        });

        // Keep the toggle next to the Login / Explore button
        var action = nav.querySelector(".login-btn");
        if (action) {
            var wrap = document.createElement("div");
            wrap.className = "nav-actions";
            nav.insertBefore(wrap, action);
            wrap.appendChild(btn);
            wrap.appendChild(action);
        } else {
            nav.appendChild(btn);
        }
    });
})();
