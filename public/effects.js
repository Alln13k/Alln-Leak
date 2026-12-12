/* Visual layer: application state and API contracts remain in app.js. */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const lowPower = navigator.deviceMemory && navigator.deviceMemory < 4;
  if (lowPower) document.body.classList.add("low-power");
  const animated = () => !reduced.matches && !lowPower;
  const intensity = (key, fallback) => {
    const value = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(key),
    );
    return Number.isFinite(value) ? value : fallback;
  };
  let transition, activeButton, previewAnimation, focusAfterLoading;

  function notify(message, type = "success") {
    const stack = document.getElementById("toast-stack");
    if (type === "success")
      stack.querySelectorAll(".toast-error").forEach((toast) => toast.remove());
    if ([...stack.children].some((toast) => toast.dataset.message === message))
      return;
    while (stack.children.length >= 3) stack.firstElementChild.remove();
    const toast = document.createElement("div");
    toast.className = `glass-toast toast-${type}`;
    toast.dataset.message = message;
    const icon = document.createElement("span");
    icon.className = "toast-icon";
    icon.textContent = type === "error" ? "!" : "✓";
    icon.setAttribute("aria-hidden", "true");
    const text = document.createElement("p");
    text.textContent = message;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "toast-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "Fermer la notification");
    toast.append(icon, text, close);
    stack.append(toast);
    function dismiss() {
      if (animated()) {
        toast.classList.add("is-leaving");
        setTimeout(() => toast.remove(), 220);
      } else toast.remove();
    }
    close.onclick = dismiss;
    setTimeout(dismiss, 5500);
  }
  function confirmAction(message) {
    const dialog = document.getElementById("confirm-dialog"),
      accept = document.getElementById("confirm-accept"),
      cancel = document.getElementById("confirm-cancel"),
      previous = document.activeElement;
    document.getElementById("confirm-message").textContent = message;
    accept.disabled = cancel.disabled = false;
    dialog.classList.toggle("is-destructive", message.startsWith("Supprimer"));
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        dialog.removeEventListener("cancel", onCancel);
        dialog.removeEventListener("click", onBackdrop);
        accept.onclick = cancel.onclick = null;
        if (typeof dialog.close === "function") dialog.close();
        else dialog.removeAttribute("open");
        focusAfterLoading=previous;
        resolve(value);
      };
      const onCancel = (event) => {
        event.preventDefault();
        finish(false);
      };
      const onBackdrop = (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          finish(false);
      };
      accept.onclick = () => finish(true);
      cancel.onclick = () => finish(false);
      dialog.addEventListener("cancel", onCancel);
      dialog.addEventListener("click", onBackdrop);
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      cancel.focus({ preventScroll: true });
    });
  }
  function moveIndicator() {
    const nav = document.querySelector(".sidebar nav"),
      active = nav?.querySelector('[aria-current="page"]'),
      indicator = nav?.querySelector(".nav-indicator");
    if (!active || !indicator) return;
    indicator.style.width = `${active.offsetWidth}px`;
    indicator.style.height = `${active.offsetHeight}px`;
    indicator.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
  }
  function updateView(update) {
    const commit = () => {
      update();
      requestAnimationFrame(moveIndicator);
    };
    if (
      !animated() ||
      !document.startViewTransition ||
      !document.body.classList.contains("effects-ready")
    ) {
      commit();
      return;
    }
    transition?.skipTransition();
    transition = document.startViewTransition(commit);
    transition.finished.catch(() => {});
  }
  function loading(active) {
    document.body.classList.toggle("is-loading", active);
    document.getElementById("loading-skeleton").hidden =
      !active || !document.getElementById("admin-content").hidden;
    if (active) {
      const focus = document.activeElement;
      activeButton =
        focus?.closest("button") ??
        focus?.closest("form")?.querySelector("button:not(.secondary)");
      activeButton?.classList.add("button-loading");
    } else {
      activeButton?.classList.remove("button-loading");
      activeButton = null;
      if(focusAfterLoading){const target=focusAfterLoading;focusAfterLoading=null;requestAnimationFrame(()=>{(target.isConnected?target:document.querySelector('.sidebar [aria-current="page"]'))?.focus({preventScroll:true});});}
    }
  }
  function count(element, total, suffix) {
    const previous = Number(element.dataset.count ?? 0);
    element.dataset.count = total;
    cancelAnimationFrame(element._countAnimation);
    if (!animated() || previous === total) {
      element.textContent = `${total} ${suffix}`;
      return;
    }
    const start = performance.now();
    function frame(time) {
      const progress = Math.min(1, (time - start) / 450);
      const value = Math.round(
        previous + (total - previous) * (1 - (1 - progress) ** 3),
      );
      element.textContent = `${value} ${suffix}`;
      if (progress < 1) element._countAnimation = requestAnimationFrame(frame);
    }
    element._countAnimation = requestAnimationFrame(frame);
  }
  function preview() {
    if (!animated()) return;
    previewAnimation?.cancel();
    previewAnimation = document.querySelector(".preview-embed")?.animate(
      [
        { opacity: 0.65, transform: "translateY(3px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 230, easing: "cubic-bezier(.22,1,.36,1)" },
    );
  }
  function connection(ready) {
    document.body.dataset.connected = ready ? "true" : "false";
    const mini = document.getElementById("sidebar-bot-status");
    if (mini) mini.textContent = ready ? "Bot connecté" : "Bot déconnecté";
  }
  window.AllnUI = {
    notify,
    confirm: confirmAction,
    transition: updateView,
    loading,
    count,
    preview,
    connection,
  };

  function decorate(scope) {
    if (!(scope instanceof Element)) return;
    for (const card of [
      scope,
      ...scope.querySelectorAll(".resource-card,.item-card,.empty"),
    ]) {
      if (
        !card.matches(".resource-card,.item-card,.empty") ||
        card.dataset.decorated
      )
        continue;
      card.dataset.decorated = "true";
      card.classList.add("glass-enter");
      card.style.setProperty(
        "--reveal-delay",
        `${Math.min([...card.parentElement.children].indexOf(card), 7) * 55}ms`,
      );
      if (card.classList.contains("empty")) {
        const icon = document.createElement("span");
        icon.className = "empty-orbit";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = "◇";
        card.prepend(icon);
      }
    }
    for (const label of [
      scope,
      ...scope.querySelectorAll("label:not(.check)"),
    ].filter((node) => node.matches("label:not(.check)"))) {
      if (label.dataset.floating) continue;
      const text = [...label.childNodes].find(
          (child) =>
            child.nodeType === Node.TEXT_NODE && child.textContent.trim(),
        ),
        input = label.querySelector("input:not([type=hidden]),textarea,select");
      if (!text || !input) continue;
      label.dataset.floating = "true";
      const caption = document.createElement("span");
      caption.className = "field-caption";
      caption.textContent = text.textContent.trim();
      text.replaceWith(caption);
    }
  }
  new MutationObserver((records) => {
    for (const record of records)
      for (const node of record.addedNodes) decorate(node);
  }).observe(document.getElementById("admin-content"), {
    childList: true,
    subtree: true,
  });
  decorate(document.body);
  const nav = document.querySelector(".sidebar nav"),
    indicator = document.createElement("div");
  indicator.className = "nav-indicator";
  indicator.setAttribute("aria-hidden", "true");
  nav.prepend(indicator);
  const paths = [
    "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
    "M8 5 3 12l5 7 M16 5l5 7-5 7 M14 3l-4 18",
    "M12 3 3 7v6c0 4 9 8 9 8s9-4 9-8V7z M8 12l3 3 5-6",
    "M4 7h16 M4 17h16 M8 4v6 M16 14v6",
    "M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h4",
  ];
  [...nav.querySelectorAll("a")].forEach((link, index) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", paths[index]);
    svg.append(path);
    link.prepend(svg);
  });
  const mini = document.createElement("div");
  mini.className = "sidebar-status";
  const dot = document.createElement("i");
  dot.setAttribute("aria-hidden", "true");
  const miniText = document.createElement("span");
  miniText.id = "sidebar-bot-status";
  miniText.textContent = "Connexion en attente";
  mini.append(dot, miniText);
  document.querySelector(".sidebar-bottom").before(mini);
  const avatar = document.createElement("span");
  avatar.className = "preview-avatar";
  avatar.textContent = "A";
  avatar.setAttribute("aria-hidden", "true");
  document.querySelector(".preview-author").prepend(avatar);
  document
    .querySelector("#liquid-distortion feDisplacementMap")
    ?.setAttribute("scale", intensity("--glass-distortion", 8));

  let frame, lastCard, lastControl, pointer;
  function reset(element) {
    if (!element) return;
    for (const name of ["--tilt-x", "--tilt-y", "--magnet-x", "--magnet-y"])
      element.style.removeProperty(name);
    element.classList.remove("pointer-active");
  }
  document.addEventListener(
    "pointermove",
    (event) => {
      if (!fine.matches || !animated() || event.pointerType === "touch") return;
      pointer = { x: event.clientX, y: event.clientY, target: event.target };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        const { x, y, target } = pointer;
        if (!(target instanceof Element)) return;
        const card = target.closest(
            ".resource-card,.item-card,.editor,.discord-preview",
          ),
          control = target.closest("button,.primary-link");
        if (lastCard !== card) reset(lastCard);
        if (lastControl !== control) reset(lastControl);
        lastCard = card;
        lastControl = control;
        for (const element of [card, control].filter(Boolean)) {
          const rect = element.getBoundingClientRect(),
            dx = Math.max(
              -0.5,
              Math.min(0.5, (x - rect.left) / rect.width - 0.5),
            ),
            dy = Math.max(
              -0.5,
              Math.min(0.5, (y - rect.top) / rect.height - 0.5),
            );
          element.style.setProperty("--mx", `${x - rect.left}px`);
          element.style.setProperty("--my", `${y - rect.top}px`);
          element.classList.add("pointer-active");
          if (element === card) {
            const tilt = intensity("--tilt-max", 3);
            element.style.setProperty("--tilt-x", `${-dy * tilt}deg`);
            element.style.setProperty("--tilt-y", `${dx * tilt}deg`);
          } else {
            const distance = intensity("--magnetic-distance", 3);
            element.style.setProperty("--magnet-x", `${dx * distance}px`);
            element.style.setProperty("--magnet-y", `${dy * distance}px`);
          }
        }
        document.documentElement.style.setProperty(
          "--parallax-x",
          `${(x / innerWidth - 0.5) * 18}px`,
        );
        document.documentElement.style.setProperty(
          "--parallax-y",
          `${(y / innerHeight - 0.5) * 14}px`,
        );
      });
    },
    { passive: true },
  );
  document.addEventListener("pointerleave", () => {
    reset(lastCard);
    reset(lastControl);
  });
  document.addEventListener(
    "scroll",
    () => {
      reset(lastCard);
      reset(lastControl);
    },
    { passive: true, capture: true },
  );
  document.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || !animated()) return;
    const rect = button.getBoundingClientRect(),
      ripple = document.createElement("span");
    ripple.className = "button-ripple";
    ripple.setAttribute("aria-hidden", "true");
    ripple.style.left = `${event.detail ? event.clientX - rect.left : rect.width / 2}px`;
    ripple.style.top = `${event.detail ? event.clientY - rect.top : rect.height / 2}px`;
    button.append(ripple);
    setTimeout(() => ripple.remove(), 650);
  });
  document.addEventListener("input", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLElement) || !animated()) return;
    input.classList.remove("input-changed");
    requestAnimationFrame(() => input.classList.add("input-changed"));
  });
  document.addEventListener("visibilitychange", () =>
    document.body.classList.toggle("effects-paused", document.hidden),
  );
  addEventListener("resize", moveIndicator, { passive: true });
  reduced.addEventListener("change", () => {
    reset(lastCard);
    reset(lastControl);
  });
  requestAnimationFrame(() => {
    document.body.classList.add("effects-ready");
    moveIndicator();
  });
})();
