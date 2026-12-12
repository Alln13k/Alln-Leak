/* Signal & Bruit: presentation only, no API or form-state changes. */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/_#";
  const jobs = new Map();
  const number = (name, fallback) => {
    const value = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(name),
    );
    return Number.isFinite(value) ? value : fallback;
  };
  const enabled = () => !reduced.matches && !document.hidden;
  const visible = (element) => {
    const rect = element.getBoundingClientRect();
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom > 0 &&
      rect.top < innerHeight
    );
  };
  function cancel(element) {
    const job = jobs.get(element);
    if (!job) return;
    cancelAnimationFrame(job.frame);
    job.overlay.remove();
    element.classList.remove("is-decoding");
    jobs.delete(element);
  }
  function decode(element, { duration = 560, typing = false } = {}) {
    if (
      !element ||
      !enabled() ||
      !visible(element) ||
      number("--decode-enabled", 1) === 0
    )
      return;
    cancel(element);
    let source = element.querySelector(":scope > .decode-source");
    if (!source) {
      source = document.createElement("span");
      source.className = "decode-source";
      source.append(...element.childNodes);
      element.append(source);
    }
    const text = source.innerText || source.textContent;
    if (!text.trim()) return;
    const overlay = document.createElement("span");
    overlay.className = "decode-overlay";
    overlay.setAttribute("aria-hidden", "true");
    element.classList.add("decode-owner", "is-decoding");
    element.append(overlay);
    const job = { overlay, frame: 0 };
    jobs.set(element, job);
    const start = performance.now();
    function tick(time) {
      if (jobs.get(element) !== job) return;
      if (!enabled() || !overlay.isConnected) {
        cancel(element);
        return;
      }
      const progress = Math.min(1, (time - start) / duration),
        resolved = Math.floor(text.length * progress);
      overlay.textContent = [...text]
        .map((character, index) =>
          index < resolved
            ? character
            : /\s/.test(character)
              ? character
              : typing
                ? " "
                : alphabet[Math.floor(Math.random() * alphabet.length)],
        )
        .join("");
      if (progress < 1) job.frame = requestAnimationFrame(tick);
      else cancel(element);
    }
    job.frame = requestAnimationFrame(tick);
  }
  function glitch(element, duration = 190) {
    if (
      !element ||
      !enabled() ||
      number("--glitch-intensity", 1) <= 0 ||
      !visible(element)
    )
      return;
    element
      .querySelectorAll(":scope > .glitch-slice")
      .forEach((slice) => slice.remove());
    const source = element.querySelector(":scope > .decode-source"),
      text = (source ?? element).innerText;
    const slices = ["slice-top", "slice-bottom"].map((name) => {
      const slice = document.createElement("span");
      slice.className = `glitch-slice ${name}`;
      slice.setAttribute("aria-hidden", "true");
      slice.textContent = text;
      element.append(slice);
      return slice;
    });
    element.classList.add("is-glitching");
    setTimeout(() => {
      slices.forEach((slice) => slice.remove());
      element.classList.remove("is-glitching");
    }, duration);
  }
  function interactive(element) {
    let label = element.querySelector(":scope > .signal-label");
    if (label) return label;
    const text = [...element.childNodes].find(
      (child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim(),
    );
    if (!text) return null;
    label = document.createElement("span");
    label.className = "signal-label";
    text.replaceWith(label);
    label.append(text);
    return label;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const element = entry.target;
        element.classList.add("signal-inview");
        if (element.matches("h1,.eyebrow,.field-caption")) decode(element);
        observer.unobserve(element);
      }
    },
    { threshold: 0.1 },
  );
  function prepare(scope) {
    if (!(scope instanceof Element)) return;
    for (const element of [
      scope,
      ...scope.querySelectorAll(
        "h1,.eyebrow,.field-caption,.resource-card,.item-card",
      ),
    ]) {
      if (
        !element.matches(
          "h1,.eyebrow,.field-caption,.resource-card,.item-card",
        ) ||
        element.dataset.signalReady
      )
        continue;
      element.dataset.signalReady = "true";
      observer.observe(element);
    }
    for (const element of [
      scope,
      ...scope.querySelectorAll("button,.sidebar nav a,.brand"),
    ])
      if (element.matches("button,.sidebar nav a,.brand")) interactive(element);
    for (const icon of scope.querySelectorAll(".empty-orbit"))
      icon.textContent = "[ / ]";
  }
  prepare(document.body);
  new MutationObserver((records) => {
    for (const record of records)
      for (const child of record.addedNodes) prepare(child);
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("pointerover", (event) => {
    const target = event.target.closest("button,.sidebar nav a,.brand");
    if (!target || target.contains(event.relatedTarget)) return;
    const label = interactive(target);
    if (label) {
      decode(label, { duration: 340 });
      glitch(label, 120);
    }
  });
  document.addEventListener("focusin", (event) => {
    const caption = event.target
      .closest("label")
      ?.querySelector(".field-caption");
    if (caption) glitch(caption, 120);
  });
  const ui = window.AllnUI;
  if (ui) {
    const transition = ui.transition,
      preview = ui.preview,
      notify = ui.notify,
      confirm = ui.confirm;
    ui.transition = (update) =>
      transition(() => {
        update();
        requestAnimationFrame(() => {
          for (const title of document.querySelectorAll(
            ".view:not([hidden]) h1,.login-section:not([hidden]) h1",
          ))
            decode(title, { duration: 650 });
        });
      });
    ui.preview = () => {
      preview();
      decode(document.getElementById("preview-title"), { duration: 420 });
    };
    ui.notify = (message, type) => {
      notify(message, type);
      const text = document.querySelector(
        "#toast-stack .glass-toast:last-child p",
      );
      decode(text, {
        duration: Math.min(700, Math.max(300, message.length * 12)),
        typing: true,
      });
    };
    ui.confirm = (message) => {
      const promise = confirm(message);
      decode(document.getElementById("confirm-title"), { duration: 450 });
      decode(document.getElementById("confirm-message"), {
        duration: 500,
        typing: true,
      });
      return promise;
    };
  }
  const cursor = document.createElement("div");
  cursor.className = "signal-cursor";
  cursor.setAttribute("aria-hidden", "true");
  document.body.append(cursor);
  const readout = document.createElement("div");
  readout.className = "signal-readout";
  readout.setAttribute("aria-hidden", "true");
  const coordinates = document.createElement("span");
  coordinates.className = "signal-coordinates";
  coordinates.textContent = "X 0000 / Y 0000";
  const clock = document.createElement("time");
  readout.append(coordinates, clock);
  document.body.append(readout);
  const formatter = new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Europe/Paris",
  });
  function tickClock() {
    if (document.hidden) return;
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.textContent = formatter.format(now) + " / PARIS";
  }
  tickClock();
  setInterval(tickClock, 1000);
  let pointer, frame;
  document.addEventListener(
    "pointermove",
    (event) => {
      if (!fine.matches || !enabled() || event.pointerType === "touch") return;
      pointer = { x: event.clientX, y: event.clientY, target: event.target };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const { x, y, target } = pointer;
        const editing = target.closest("input,textarea,select");
        document.body.classList.add("cursor-ready");
        cursor.style.opacity = editing ? "0" : "1";
        cursor.style.transform = `translate3d(${x - 8}px,${y - 8}px,0)`;
        cursor.classList.toggle(
          "is-interactive",
          Boolean(target.closest("button,a")),
        );
        coordinates.textContent = `X ${String(Math.round(x)).padStart(4, "0")} / Y ${String(Math.round(y)).padStart(4, "0")}`;
      });
    },
    { passive: true },
  );
  document.addEventListener("pointerleave", () => {
    cursor.style.opacity = "0";
  });
  let timer;
  function schedule() {
    clearTimeout(timer);
    if (!enabled()) return;
    timer = setTimeout(
      () => {
        const title =
          document.querySelector(".view:not([hidden]) h1") ??
          document.querySelector(".login-section:not([hidden]) h1");
        glitch(title);
        schedule();
      },
      6000 + Math.random() * 6000,
    );
  }
  function pause() {
    clearTimeout(timer);
    for (const element of jobs.keys()) cancel(element);
    document
      .querySelectorAll(".is-glitching")
      .forEach((element) => element.classList.remove("is-glitching"));
    if (reduced.matches) {
      document.body.classList.remove("cursor-ready");
      cursor.style.opacity = "0";
    }
    if (!document.hidden) {
      tickClock();
      schedule();
    }
  }
  document.addEventListener("visibilitychange", pause);
  reduced.addEventListener("change", pause);
  schedule();
})();

// Plaque monochrome calculée une seule fois. La caméra bouge en CSS.
(() => {
  const fade = t => t ** 3 * (t * (6 * t - 15) + 10);
  const mix = (a, b, t) => a + (b - a) * t;
  function perlin(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    const u = x - i, v = y - j;
    function dot(dx, dy) {
      const angle = Math.sin((i + dx) * 127.1 + (j + dy) * 311.7) * 43758;
      return Math.cos(angle) * (u - dx) + Math.sin(angle) * (v - dy);
    }
    return mix(mix(dot(0,0), dot(1,0), fade(u)),
      mix(dot(0,1), dot(1,1), fade(u)), fade(v));
  }
  function draw(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height } = canvas;
    const pattern = canvas.dataset.pattern;
    ctx.fillStyle = ctx.strokeStyle = "white";
    if (pattern === "terrain") {
      ctx.lineWidth = 2;
      for (let k = 0; k < 78; k++) {
        ctx.beginPath();
        for (let x = 0; x <= width; x += 3) {
          const t = x / width, z = k / 78;
          const ridge = (c, w) => Math.exp(-(((t - c) / w) ** 2));
          const y = 310 + 350*z - 245*ridge(.62+.29*z,.14)
            - 175*ridge(.98-.15*z,.11) - 125*ridge(.28-.24*z,.14)
            + 83*perlin(t*5, z*2) + 24*perlin(t*15, z*3);
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      return;
    }
    const bayer = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
    const step = pattern === "halftone" ? 14 : 3;
    for (let x = 0; x < width; x += step) {
      for (let y = 0; y < height; y += step) {
        if (pattern === "halftone") {
          ctx.beginPath();
          ctx.arc(x,y,6*x/width,0,Math.PI*2);
          ctx.fill();
        } else if (pattern === "noise" ? Math.random() < .18 :
          bayer[(x/step)%4 + 4*((y/step)%4)] < 16*x/width) {
          ctx.fillRect(x,y,2,2);
        }
      }
    }
  }
  document.querySelectorAll("canvas[data-pattern]").forEach(draw);
  const motion = matchMedia("(prefers-reduced-motion: no-preference) and (pointer:fine)");
  for (const hero of document.querySelectorAll(".atlas")) {
    hero.addEventListener("pointermove", e => {
      if (!motion.matches || document.hidden) return;
      const box = hero.getBoundingClientRect();
      hero.style.setProperty("--pan", (e.clientX - box.left)/box.width - .5);
    });
    hero.addEventListener("pointerleave", () => hero.style.setProperty("--pan", 0));
  }
  const pause = () => document.documentElement.classList.toggle("paused", document.hidden);
  document.addEventListener("visibilitychange", pause);
  pause();
})();
