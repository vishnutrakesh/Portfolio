const menuButton = document.querySelector(".menu-toggle");
    const navigation = document.querySelector(".nav");

    const light = document.querySelector(".grid-light");
    let pointer = null;

    function moveLight() {
      if (!pointer) return;
      light.style.setProperty("--x", `${pointer.x + scrollX}px`);
      light.style.setProperty("--y", `${pointer.y + scrollY}px`);
    }
    function resize() {
      const cell = innerWidth <= 760 ? 58 : Math.round(innerWidth * .04);
      document.documentElement.style.setProperty("--cell", `${cell}px`);
      light.style.height = `${document.body.offsetHeight}px`;
    }
    addEventListener("scroll", moveLight, { passive: true });
    new ResizeObserver(resize).observe(document.body);
    addEventListener("resize", resize);
    resize();

    // Constellations
    const canvas = document.querySelector(".life");
    const ctx = canvas.getContext("2d");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const REACH = 170, LINK = 125;   // cursor radius, longest connection (px)
    let stars = [], w = 0, h = 0, scrolling = false, scrollTimer;

    function fit() {
      const ratio = devicePixelRatio || 1;
      const oldW = w, oldH = h;
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * ratio; canvas.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      // phone address bars change the height while scrolling: keep the same stars
      if (w === oldW && oldH) stars.forEach((s) => { s.y *= h / oldH; });
      else stars = Array.from({ length: Math.min(110, Math.max(40, Math.round(w * h / 11000))) }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - .5) * 8, vy: (Math.random() - .5) * 8,
        r: Math.random() + .8
      }));
      if (still) draw();
    }
    function draw() {
      ctx.clearRect(0, 0, w, h);
      const near = [];
      stars.forEach((s) => {
        const pull = pointer && !scrolling ? Math.max(0, 1 - Math.hypot(s.x - pointer.x, s.y - pointer.y) / REACH) : 0;
        if (pull) near.push({ s, pull });
        ctx.fillStyle = `rgba(0,237,69,${.4 + pull * .6})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r + pull, 0, Math.PI * 2); ctx.fill();
      });
      ctx.lineWidth = .7;
      near.forEach((p, i) => near.slice(i + 1).forEach((q) => {
        const d = Math.hypot(p.s.x - q.s.x, p.s.y - q.s.y);
        if (d > LINK) return;
        ctx.strokeStyle = `rgba(0,237,69,${(1 - d / LINK) * Math.min(1, (p.pull + q.pull) * 1.5)})`;
        ctx.beginPath(); ctx.moveTo(p.s.x, p.s.y); ctx.lineTo(q.s.x, q.s.y); ctx.stroke();
      }));
    }
    let last = 0;
    function frame(time) {
      const dt = Math.min((time - last) / 1000, .05);
      last = time;
      stars.forEach((s) => {
        s.x = (s.x + s.vx * dt + w) % w;
        s.y = (s.y + s.vy * dt + h) % h;
      });
      draw();
      requestAnimationFrame(frame);
    }

    // one pointer for mouse, pen and finger
    function point(x, y) {
      pointer = { x, y };
      light.style.opacity = 1;
      moveLight();
      if (still) draw();
    }
    function release() {
      pointer = null;
      light.style.opacity = 0;
      if (still) draw();
    }
    addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") point(e.clientX, e.clientY); });
    document.documentElement.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") release(); });
    // touch events keep firing while the page scrolls
    const finger = (e) => point(e.touches[0].clientX, e.touches[0].clientY);
    addEventListener("touchstart", finger, { passive: true });
    addEventListener("touchmove", finger, { passive: true });
    addEventListener("touchend", release);
    addEventListener("touchcancel", release);

    addEventListener("scroll", () => {
      scrolling = true;
      if (still) draw();
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => { scrolling = false; if (still) draw(); }, 200);
    }, { passive: true });

    addEventListener("resize", fit);
    fit();
    if (!still) requestAnimationFrame(frame);

    menuButton.addEventListener("click", () => {
      const isOpen = navigation.classList.toggle("open");
      menuButton.setAttribute("aria-expanded", String(isOpen));
      menuButton.textContent = isOpen ? "CLOSE −" : "MENU +";
    });

    document.querySelectorAll(".nav a").forEach((link) => {
      link.addEventListener("click", () => {
        navigation.classList.remove("open");
        menuButton.setAttribute("aria-expanded", "false");
        menuButton.textContent = "MENU +";
        document.querySelectorAll(".nav a").forEach((item) => item.classList.remove("active"));
        link.classList.add("active");
      });
    });

    const year = document.getElementById("year");
    if (year) year.textContent = new Date().getFullYear();
  
    // Status line: most recently pushed public repo
    const GITHUB_USER = "vishnutrakesh";
    const statusLine = document.getElementById("status");

    function ago(date) {
      const seconds = Math.round((new Date(date) - Date.now()) / 1000);
      const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
      for (const [unit, size] of [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60]])
        if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
      return "just now";
    }

    fetch(`https://api.github.com/users/${GITHUB_USER}/repos?sort=pushed&per_page=10`)
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((repos) => {
        const repo = repos.find((r) => !r.fork);
        if (!repo) return;
        const link = document.createElement("a");
        link.href = repo.html_url;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = repo.name;
        statusLine.replaceChildren("Last pushed to ", link, "on Github, " ` ${ago(repo.pushed_at)}`);
        statusLine.parentElement.style.visibility = "visible";
      })
      .catch(() => {});   // offline or rate-limited: the line stays hidden