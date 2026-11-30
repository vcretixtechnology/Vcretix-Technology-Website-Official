const menu = document.querySelector("#mobnav");
const toggle = document.querySelector(".menu-toggle");
if (typeof menu.showModal === "function") {
  toggle.hidden = false;
  toggle.addEventListener("click", () => {
    menu.showModal();
    toggle.setAttribute("aria-expanded", "true");
    document.body.classList.add("locked");
    menu.querySelector("button").focus();
  });
  menu.querySelector(".close").addEventListener("click", () => menu.close());
  menu
    .querySelectorAll("a")
    .forEach((link) => link.addEventListener("click", () => menu.close()));
  menu.addEventListener("close", () => {
    toggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("locked");
    toggle.focus({ preventScroll: true });
  });
  matchMedia("(min-width:761px)").addEventListener("change", (e) => {
    if (e.matches && menu.open) menu.close();
  });
}
document
  .querySelectorAll("[data-year]")
  .forEach((el) => (el.textContent = new Date().getFullYear()));
const header = document.querySelector(".site-head");
const setHeader = () => header.classList.toggle("scrolled", scrollY > 8);
window.addEventListener("scroll", setHeader, { passive: true });
setHeader();

const motionPreference = matchMedia("(prefers-reduced-motion: no-preference)");
const sessionKey = "vcretix-intro-v4";
const introDialog = document.querySelector("#brand-intro");
const introReplay = document.querySelector("[data-replay-intro]");

function playIntroduction({ replay = false } = {}) {
  const dialog = introDialog;
  if (
    !dialog ||
    dialog.open ||
    document.body.dataset.intro === "false" ||
    typeof dialog.showModal !== "function"
  )
    return;

  if (!replay) {
    if (!motionPreference.matches) return;
    try {
      if (sessionStorage.getItem(sessionKey)) return;
    } catch {
      // A homepage opened from disk can lack session storage.
      if (document.body.dataset.page !== "index" || history.state?.vcretixIntro)
        return;
    }
  }

  const root = document.documentElement;
  const cleanups = new AbortController();
  const options = { signal: cleanups.signal };
  let finished = false;
  let handoff;
  let deadline;
  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(deadline);
    clearTimeout(handoff);
    cleanups.abort();
    root.classList.remove("brand-intro-open");
    root.classList.add("intro-handoff");
    if (dialog.open) dialog.close();
  }

  root.classList.remove("intro-handoff");
  try {
    const mark = dialog.querySelector("template");
    if (mark) mark.replaceWith(mark.content.cloneNode(true));
    const image = dialog.querySelector(".intro-mark img");
    image.addEventListener("error", finish, options);
    dialog
      .querySelector(".intro-skip")
      .addEventListener("click", finish, options);
    dialog.addEventListener(
      "cancel",
      (event) => {
        event.preventDefault();
        finish();
      },
      options,
    );
    dialog.addEventListener("close", finish, options);
    dialog.addEventListener(
      "animationend",
      (event) => {
        if (event.target === dialog && event.animationName === "intro-curtain")
          finish();
      },
      options,
    );
    window.addEventListener("pagehide", finish, options);
    motionPreference.addEventListener(
      "change",
      (event) => {
        if (!event.matches) finish();
      },
      options,
    );
    // Native dialog handles focus, keyboard modality and restoration.
    deadline = setTimeout(finish, 3900);
    dialog.toggleAttribute("data-manual", replay);
    dialog.showModal();
    root.classList.add("brand-intro-open");
    try {
      sessionStorage.setItem(sessionKey, "1");
    } catch {
      try {
        history.replaceState({ ...history.state, vcretixIntro: true }, "");
      } catch {
        // The animation can still finish when both storage methods are unavailable.
      }
    }
    handoff = setTimeout(() => root.classList.add("intro-handoff"), 2820);
  } catch {
    finish();
  }
}
if (
  introDialog &&
  introReplay &&
  document.body.dataset.intro !== "false" &&
  typeof introDialog.showModal === "function"
) {
  introReplay.hidden = false;
  introReplay.addEventListener("click", (event) => {
    playIntroduction({ replay: true });
    if (introDialog.open) event.preventDefault();
  });
}
playIntroduction();

function enableScrollMotion() {
  if (
    document.body.dataset.motion === "false" ||
    !motionPreference.matches ||
    !("IntersectionObserver" in window)
  )
    return;

  const targets = new Map();
  const groups = [
    [
      "rule",
      ".section-head,.discipline,.case-copy .project-meta,.cta-body .kicker",
    ],
    [
      "type",
      ".page-head h1,.split h2,.svc-heading h2,.case-copy h2,.cta-body h2,.policy h2",
    ],
    [
      "rise",
      ".cap-card,.why>div,.process li,.split .lede,.pair>div,.cta-body .actions,.footer .foot-grid>div,.foot-grid>div,.field,.page-head p,#enquiry h2,.policy p",
    ],
    [
      "image",
      ".feature,.case-visual,.identity,.founders article,.result .success-mark",
    ],
    [
      "side",
      ".scope li,.values li,.case-copy li,.service-detail .button,.contact-aside",
    ],
    ["icon", ".svc-icon"],
  ];
  for (const [effect, selector] of groups) {
    for (const element of document.querySelectorAll(selector))
      targets.set(element, effect);
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const element = entry.target;
        element.dataset.enter = targets.get(element);
        targets.delete(element);
        io.unobserve(element);
      }
    },
    { threshold: 0, rootMargin: "0px 0px -2% 0px" },
  );

  for (const group of document.querySelectorAll(
    ".cap-grid,.why,.scope,.process,.feature-grid,.founders,.values,.form-grid,.foot-grid",
  )) {
    Array.from(group.children).forEach((element, index) => {
      if (targets.has(element)) element.dataset.lag = String(index % 4);
    });
  }
  for (const element of targets.keys()) io.observe(element);

  document.addEventListener("animationend", (event) => {
    if (
      event.animationName.startsWith("motion-") &&
      event.target.dataset.enter
    ) {
      delete event.target.dataset.enter;
      delete event.target.dataset.lag;
    }
  });

  // Filters and device switches use the existing hidden attribute. Observe only
  // these nodes, so animation never controls a project's actual visibility.
  const changes = new MutationObserver((records) => {
    for (const { target } of records) {
      if (target.hidden || !motionPreference.matches) continue;
      const element = target.matches(".case")
        ? target.querySelector(".case-visual")
        : target;
      if (element) {
        targets.set(element, "image");
        io.observe(element);
      }
    }
  });
  for (const node of document.querySelectorAll(".case,.deskshot,.phoneshot")) {
    changes.observe(node, { attributes: true, attributeFilter: ["hidden"] });
  }
  motionPreference.addEventListener("change", (event) => {
    if (!event.matches) {
      io.disconnect();
      changes.disconnect();
      targets.clear();
      document
        .querySelectorAll("[data-enter]")
        .forEach((element) => delete element.dataset.enter);
    }
  });
}
enableScrollMotion();

const sculpture = document.querySelector(".sculpture");
if (
  sculpture &&
  document.body.dataset.motion !== "false" &&
  motionPreference.matches &&
  matchMedia("(hover:hover) and (pointer:fine)").matches
) {
  const image = sculpture.querySelector("img");
  let frame;
  let animation;
  const reset = () => {
    cancelAnimationFrame(frame);
    animation?.cancel();
  };
  sculpture.addEventListener(
    "pointermove",
    ({ clientX, clientY }) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!motionPreference.matches) return;
        const rect = sculpture.getBoundingClientRect();
        const x = ((clientX - rect.left) / rect.width - 0.5) * 8;
        const y = ((clientY - rect.top) / rect.height - 0.5) * 8;
        const before = getComputedStyle(image).transform;
        animation?.cancel();
        animation = image.animate(
          [
            { transform: before },
            { transform: `translate(${x}px,${y}px) scale(1.036)` },
          ],
          { duration: 180, fill: "forwards", easing: "ease-out" },
        );
      });
    },
    { passive: true },
  );
  sculpture.addEventListener("pointerleave", reset);
  motionPreference.addEventListener("change", reset);
}
