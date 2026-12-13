// Shared header & footer for every page
(function () {
  const page = document.body.dataset.page || "";
  const logo = `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#16213a"/><path d="M16 4a12 12 0 0 1 0 24z" fill="#0e7469"/><circle cx="16" cy="16" r="5" fill="#f6f3ec"/><circle cx="16" cy="16" r="2.2" fill="#16213a"/></svg>`;
  const links = [
    ["index.html", "Home", "home"],
    ["simulate.html", "Simulations", "simulate"],
    ["institutions.html", "For Institutions", "institutions"],
    ["about.html", "About & Sources", "about"],
    ["feedback.html", "Feedback", "feedback"],
  ];
  const nav = links.map(([href, label, key]) =>
    `<a href="${href}"${key === page ? ' aria-current="page"' : ""}>${label}</a>`).join("");
  const header = document.createElement("header");
  header.className = "site-header";
  header.innerHTML = `<div class="wrap">
    <a class="brand" href="index.html">${logo}<span>SymptomVerse</span></a>
    <button class="menu-toggle" aria-expanded="false" aria-controls="mainnav">Menu</button>
    <nav class="nav" id="mainnav" aria-label="Main">${nav}<a class="btn btn-primary btn-sm" href="simulate.html">Try free demo</a></nav>
  </div>`;
  document.body.prepend(header);
  const toggle = header.querySelector(".menu-toggle");
  toggle.addEventListener("click", () => {
    const n = header.querySelector(".nav");
    n.classList.toggle("open");
    toggle.setAttribute("aria-expanded", n.classList.contains("open"));
  });

  const footer = document.createElement("footer");
  footer.className = "site-footer";
  footer.innerHTML = `<div class="wrap">
    <div><strong style="color:var(--ink)">SymptomVerse</strong> · An educational project by Group G-42<br>
    <span class="small">Educational simulations only — not a diagnostic or treatment tool.</span></div>
    <div><a href="about.html#disclaimer">Disclaimer</a><a href="about.html#privacy">Privacy</a><a href="feedback.html">Feedback</a><a href="institutions.html#pilot">Contact</a></div>
  </div>`;
  document.body.append(footer);
})();

// Small helper used by forms: posts JSON to /api/feedback; falls back to localStorage when offline / preview.
window.svSubmit = async function (payload) {
  payload.submittedAt = new Date().toISOString();
  try {
    const r = await fetch("/api/feedback", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return { ok: true, stored: "server" };
  } catch (e) {
    try {
      const list = JSON.parse(localStorage.getItem("sv_pending_feedback") || "[]");
      list.push(payload);
      localStorage.setItem("sv_pending_feedback", JSON.stringify(list));
    } catch (_) {}
    return { ok: true, stored: "local" };
  }
};
