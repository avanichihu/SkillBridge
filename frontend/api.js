// Shared sign-in helper. Every page loads this. Exposes window.SB.
window.SB = (function () {
    var TOKEN = "skillbridgeToken", USER = "skillbridgeUser";
    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function del(k) { try { localStorage.removeItem(k); } catch (e) {} }

    function token() { return get(TOKEN); }
    function user() { try { return JSON.parse(get(USER) || "null"); } catch (e) { return null; } }
    function setSession(t, student) {
        set(TOKEN, t);
        set(USER, JSON.stringify(student));
        set("skillbridgeStudentName", student.name);
    }
    function logout() { del(TOKEN); del(USER); location.href = "login.html"; }

    // Only allow redirects to pages on this site.
    function safeNext(n) { return n && /^[A-Za-z0-9_\-\.\/\?=&%]+$/.test(n) && n.indexOf("//") === -1 && n.charAt(0) !== "/" ? n : "dashboard.html"; }
    function goLogin() {
        var here = location.pathname.split("/").pop() + location.search;
        location.href = "login.html?next=" + encodeURIComponent(here);
    }
    // Call at the top of a page that needs a signed-in student.
    function requireLogin() {
        if (!token()) { goLogin(); return false; }
        return true;
    }

    // fetch wrapper: adds the token, returns parsed JSON, throws Error(message) with .status on failure.
    async function api(path, opts) {
        opts = opts || {};
        var headers = Object.assign({}, opts.headers || {});
        if (token()) headers["Authorization"] = "Bearer " + token();
        if (opts.body && typeof opts.body !== "string") {
            headers["Content-Type"] = "application/json";
            opts.body = JSON.stringify(opts.body);
        }
        var r = await fetch(path, Object.assign({}, opts, { headers: headers }));
        var data = {};
        try { data = await r.json(); } catch (e) {}
        if (r.status === 401 && token()) { del(TOKEN); del(USER); goLogin(); }
        if (!r.ok) { var err = new Error(data.error || "Something went wrong."); err.status = r.status; err.data = data; throw err; }
        return data;
    }

    // Navbar button: "Login" when signed out, "Log out" when signed in.
    document.addEventListener("DOMContentLoaded", function () {
        var btn = document.querySelector(".navbar .login-btn");
        if (!btn) return;
        var u = user();
        if (u && token()) {
            btn.textContent = "Log out (" + u.name.split(" ")[0] + ")";
            btn.setAttribute("href", "#");
            btn.addEventListener("click", function (e) { e.preventDefault(); logout(); });
        } else {
            btn.textContent = "Login";
            btn.setAttribute("href", "login.html");
        }
    });

    return { token: token, user: user, setSession: setSession, logout: logout, requireLogin: requireLogin, api: api, safeNext: safeNext };
})();
