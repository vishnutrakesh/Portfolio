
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

    let snake, food, wait = 0;
    const size = () => view.cell / 2;
    const random = () => [rand(view.w / size()), Math.ceil(scrollY / size()) + rand(view.h / size() - 1)];
    const inside = ([x, y]) => x >= 0 && x < Math.floor(view.w / size()) &&
      y >= Math.floor(scrollY / size()) && y < (scrollY + view.h) / size();
    function reset() { snake = [random()]; food = random(); }
    function step() {
      const taken = (p) => snake.some((s) => s[0] === p[0] && s[1] === p[1]);
      const away = (p) => Math.abs(p[0] - food[0]) + Math.abs(p[1] - food[1]);
      const next = [[1,0],[-1,0],[0,1],[0,-1]]
        .map(([x, y]) => [snake[0][0] + x, snake[0][1] + y])
        .filter((p) => inside(p) && !taken(p))
        .sort((a, b) => away(a) - away(b))[0];
      if (!next || snake.length > 30) return reset();
      snake.unshift(next);
      if (away(next) === 0) food = random(); else snake.pop();
    }
    function scene(dt) {
      if (!inside(snake[0])) reset();
      if (!inside(food)) food = random();
      wait += dt;
      if (wait > .22) { wait = 0; step(); }
      const s = size();
      snake.forEach(([x, y], i) => {
        ctx.fillStyle = `rgba(0,237,69,${i ? .5 * (1 - i / snake.length) + .12 : .8})`;
        ctx.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
      });
      dot((food[0] + .5) * s, (food[1] + .5) * s, 4, .9);
    }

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
  