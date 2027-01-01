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
    addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      pointer = { x: event.clientX, y: event.clientY };
      light.style.opacity = 1;
      moveLight();
    });
    document.documentElement.addEventListener("pointerleave", () => { light.style.opacity = 0; });
    addEventListener("scroll", moveLight, { passive: true });
    new ResizeObserver(resize).observe(document.body);
    addEventListener("resize", resize);
    resize();

    const canvas = document.querySelector(".life");
    const ctx = canvas.getContext("2d");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = (n) => Math.floor(Math.random() * n);
    const view = {};
    let last = 0;

    function fit() {
      const ratio = devicePixelRatio || 1;
      view.w = canvas.clientWidth;
      view.h = canvas.clientHeight;
      view.cell = innerWidth <= 760 ? 58 : Math.round(innerWidth * .04);
      canvas.width = view.w * ratio;
      canvas.height = view.h * ratio;
      reset();
    }
    function frame(time) {
      const dt = Math.min((time - last) / 1000, .05);
      last = time;
      const ratio = devicePixelRatio || 1;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, view.w, view.h);
      ctx.translate(-scrollX, -scrollY);
      scene(dt);
      requestAnimationFrame(frame);
    }
    const visible = (x, y) => x >= -2 && x <= view.w / view.cell + 2 &&
      y >= scrollY / view.cell - 2 && y <= (scrollY + view.h) / view.cell + 2;
    const spot = () => [rand(view.w / view.cell + 1), Math.floor(scrollY / view.cell) + rand(view.h / view.cell + 1)];
    const line = (a, b, c, d, alpha, width = 2) => {
      ctx.strokeStyle = `rgba(0,237,69,${alpha})`;
      ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
    };
    const dot = (x, y, r, alpha) => {
      ctx.fillStyle = `rgba(0,237,69,${alpha})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    };

    // Circuit builder
    // boxes (in page coordinates) around every line of text, plus cards and links
    function textBoxes() {
      const boxes = [], range = document.createRange();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.textContent.trim() || node.parentElement.closest("script, style")) continue;
        range.selectNodeContents(node);
        boxes.push(...range.getClientRects());
      }
      document.querySelectorAll(".card, .socials a, .primary-link, .site-header")
        .forEach((el) => boxes.push(el.getBoundingClientRect()));
      return boxes.map((r) => ({ left: r.left + scrollX, right: r.right + scrollX, top: r.top + scrollY, bottom: r.bottom + scrollY }));
    }
    const hits = (boxes, x, y, pad) => boxes.some((r) =>
      x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad);
    function clearPath(boxes, t) {
      for (let d = 0, end = length(t); d <= end; d += .1) {
        const [x, y] = along(t, d);
        if (hits(boxes, x * view.cell, y * view.cell, 6)) return false;
      }
      return true;
    }
    const LIMIT = 24;                 // most chips on the page at once
    let chips = [], traces = [], clock = 0, builtWidth = 0;

    const length = (t) => Math.abs(t.b.x - t.a.x) + Math.abs(t.b.y - t.a.y);
    // point d grid squares along a trace: across first, then up or down
    function along(t, d) {
      const across = Math.abs(t.b.x - t.a.x);
      return d <= across
        ? [t.a.x + Math.sign(t.b.x - t.a.x) * d, t.a.y]
        : [t.b.x, t.a.y + Math.sign(t.b.y - t.a.y) * (d - across)];
    }
    function addChip(x, y) {
      if (chips.some((c) => c.x === x && c.y === y)) return false;
      const boxes = textBoxes();
      if (hits(boxes, x * view.cell, y * view.cell, 18)) return false;
      const chip = { x, y };
      chips.slice()
        .sort((a, b) => length({ a, b: chip }) - length({ a: b, b: chip }))
        .filter((c) => length({ a: c, b: chip }) <= 14 && clearPath(boxes, { a: c, b: chip }))
        .slice(0, 2)
        .forEach((c) => traces.push({ a: c, b: chip, grown: 0 }));
      chips.push(chip);
      if (chips.length > LIMIT) {
        const old = chips.shift();
        traces = traces.filter((t) => t.a !== old && t.b !== old);
      }
      return true;
    }
    function reset() {
      if (view.w === builtWidth) return;
      builtWidth = view.w;
      chips = []; traces = [];
      const across = Math.floor(view.w / view.cell), top = Math.floor(scrollY / view.cell);
      (innerWidth <= 760 ? [[.8, 8], [.8, 11], [.7, 8]] : [[.68, 3], [.86, 4], [.76, 7], [.92, 9]]).forEach(([x, y]) => {
        // if a starting spot is taken by text, try further down
        for (let down = 0; down < 8; down++)
          if (addChip(Math.round(across * x), top + y + down)) break;
      });
    }
    addEventListener("click", (event) => {
      if (event.target.closest("a, button, p, h1, h2, h3")) return;
      addChip(Math.round(event.pageX / view.cell), Math.round(event.pageY / view.cell));
    });
    function path(t, from, to, alpha, width) {
      const c = view.cell, corner = Math.abs(t.b.x - t.a.x);
      const stops = [from, ...(corner > from && corner < to ? [corner] : []), to].map((d) => along(t, d));
      for (let i = 1; i < stops.length; i++)
        line(stops[i - 1][0] * c, stops[i - 1][1] * c, stops[i][0] * c, stops[i][1] * c, alpha, width);
    }
    function scene(dt) {
      const c = view.cell;
      clock += dt;
      traces.forEach((t) => {
        const total = length(t);
        t.grown = Math.min(total, t.grown + dt * 8);
        path(t, 0, t.grown, .3, 1.5);
        if (t.grown === total) {
          const head = (clock * 3) % (total + 2);
          if (head <= total) {
            path(t, Math.max(0, head - .7), head, .8, 2);
            const [x, y] = along(t, head);
            dot(x * c, y * c, 2.5, .9);
          }
        }
      });
      chips.forEach((chip) => {
        const x = chip.x * c, y = chip.y * c;
        for (const o of [-5, 5]) {
          line(x - 15, y + o, x + 15, y + o, .55, 2);
          line(x + o, y - 15, x + o, y + 15, .55, 2);
        }
        ctx.fillStyle = "#0e110e";
        ctx.fillRect(x - 10, y - 10, 20, 20);
        ctx.strokeStyle = "rgba(0,237,69,.75)";
        ctx.strokeRect(x - 10, y - 10, 20, 20);
        dot(x - 5, y - 5, 1.8, .9);
      });
    }

    addEventListener("resize", fit);
    fit();
    // text moves once the web fonts load, so place the starting chips again
    document.fonts.ready.then(() => { builtWidth = 0; reset(); });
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
        statusLine.replaceChildren("Last pushed to ", link, " on GitHub, ", ` ${ago(repo.pushed_at)}`);
        statusLine.parentElement.style.visibility = "visible";
      })
      .catch(() => {});   // offline or rate-limited: the line stays hidden