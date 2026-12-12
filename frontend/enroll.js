// Server-side enroll. Loaded after script.js, so it replaces the old localStorage version.
async function enrollCourse() {
    var id = new URLSearchParams(location.search).get("course");
    if (!id) return;
    if (!SB.token()) { location.href = "login.html?next=" + encodeURIComponent("course-details.html?course=" + id); return; }
    try {
        await SB.api("/api/courses/" + encodeURIComponent(id) + "/enroll", { method: "POST" });
        location.href = "learning.html?course=" + encodeURIComponent(id);
    } catch (e) { alert(e.message); }
}
