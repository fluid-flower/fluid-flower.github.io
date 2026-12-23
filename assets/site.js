(() => {
  "use strict";
  const root = document.documentElement;
  const languages = ["ko", "en", "ja", "de", "zh"];
  const htmlLang = (lang) => lang === "zh" ? "zh-Hans" : lang;
  const browserLanguage = (tag) => {
    const t = String(tag).toLowerCase();
    if (t.startsWith("zh")) return /hant|-tw|-hk|-mo/.test(t) ? null : "zh";
    return t.slice(0, 2);
  };
  const select = document.getElementById("languageSelect");
  const supported = (lang) => languages.includes(lang);
  const blockLanguages = [...new Set([...document.querySelectorAll("[data-language]")].map((el) => el.dataset.language))];
  const available = blockLanguages.length ? languages.filter((lang) => blockLanguages.includes(lang)) : languages;
  function resolve(lang) {
    if (available.includes(lang)) return lang;
    if (available.includes("en")) return "en";
    return available[0] || "en";
  }
  function setText(el, text) {
    let target = el;
    while (target.children.length === 1 && ![...target.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim())) target = target.children[0];
    if (target.children.length === 0) {
      if (target.textContent !== text) target.textContent = text;
    }
  }
  function apply(lang) {
    lang = resolve(supported(lang) ? lang : "en");
    root.lang = htmlLang(lang);
    document.querySelectorAll("[data-ko]").forEach((el) => setText(el, el.getAttribute("data-" + lang) || el.getAttribute("data-en") || el.dataset.ko));
    document.querySelectorAll("[data-aria-ko]").forEach((el) => el.setAttribute("aria-label", el.getAttribute("data-aria-" + lang) || el.getAttribute("data-aria-en") || el.getAttribute("data-aria-ko")));
    document.querySelectorAll("[data-language]").forEach((el) => {
      el.hidden = el.dataset.language !== lang;
    });
    document.querySelectorAll("video[data-scene]").forEach((el) => {
      const base = el.dataset.scene + lang;
      if (el.poster.endsWith(base + ".webp")) return;
      el.poster = base + ".webp";
      el.src = base + ".mp4";
      if (el.dataset.seen) start(el);
    });
    if (select) {
      [...select.options].forEach((option) => {
        const ok = available.includes(option.value);
        option.hidden = !ok;
        option.disabled = !ok;
      });
      select.value = lang;
    }
    document.querySelectorAll('a[href^="/"]').forEach((el) => {
      const url = new URL(el.getAttribute("href"), location.origin);
      url.searchParams.set("lang", lang);
      el.setAttribute("href", url.pathname + url.search + url.hash);
    });
    try {
      localStorage.setItem("site-language", lang);
    } catch {
    }
    orderStores(lang);
    return lang;
  }
  function initialLanguage() {
    const fromUrl = new URLSearchParams(location.search).get("lang");
    if (supported(fromUrl)) return fromUrl;
    let saved = null;
    try {
      saved = localStorage.getItem("site-language") || localStorage.getItem("swipeTheFlowLanguage");
    } catch {
    }
    if (supported(saved)) return saved;
    for (const tag of navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""]) {
      const lang = browserLanguage(tag);
      if (supported(lang)) return lang;
    }
    return "en";
  }
  function orderStores(lang) {
    const ua = navigator.userAgent;
    const first = /android/i.test(ua) ? ["play", "apple", "steam"] : /iphone|ipad|ipod|macintosh/i.test(ua) || lang === "ko" ? ["apple", "play", "steam"] : ["steam", "apple", "play"];
    document.querySelectorAll(".actions[data-stores]").forEach((box) => {
      first.map((name) => box.querySelector(`[data-store="${name}"]`)).filter(Boolean).forEach((el, index) => {
        el.classList.toggle("primary", index === 0);
        el.hidden = el.dataset.store === "steam" && lang === "ko";
        box.append(el);
      });
    });
    const phone = /android|iphone|ipad|ipod/i.test(ua) || /macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
    const shop = phone && document.querySelector(`[data-store="${first[0]}"]`);
    if (shop) document.querySelectorAll(".card .cover").forEach((el) => {
      el.href = shop.href;
    });
  }
  const saveData = navigator.connection && navigator.connection.saveData;
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let paused = Boolean(saveData || reduceMotion);
  const films = [...document.querySelectorAll("video[data-film]")];
  function start(el) {
    if (!paused && !(el.dataset.film === "once" && el.ended)) {
      el.muted = true;
      el.play().catch(() => {
      });
    }
  }
  function setPaused(value) {
    paused = value;
    root.classList.toggle("paused", paused);
    document.querySelectorAll(".motion").forEach((button) => button.setAttribute("aria-pressed", String(paused)));
    films.forEach((el) => {
      if (paused) el.pause();
      else if (el.dataset.seen) start(el);
    });
  }
  apply(initialLanguage());
  root.classList.remove("translating");
  select?.addEventListener("change", () => {
    const lang = apply(select.value);
    const url = new URL(location.href);
    url.searchParams.set("lang", lang);
    history.replaceState(null, "", url);
  });
  if (paused) films.forEach((el) => {
    el.removeAttribute("autoplay");
    el.pause();
  });
  setPaused(paused);
  document.querySelectorAll(".motion").forEach((button) => button.addEventListener("click", () => setPaused(!paused)));
  if ("IntersectionObserver" in window) {
    const seen = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) {
        target.dataset.seen = "1";
        start(target);
      } else {
        delete target.dataset.seen;
        target.pause();
      }
    }), { threshold: 0.25 });
    films.forEach((el) => seen.observe(el));
  } else films.forEach((el) => {
    el.dataset.seen = "1";
    start(el);
  });
  const how = document.getElementById("how-film");
  const beats = [...document.querySelectorAll(".beats li")];
  if (how && beats.length) {
    const from = beats.map((li) => Number(li.dataset.from));
    const end = () => how.duration || from[from.length - 1] + 1;
    const draw = () => {
      const now = how.currentTime;
      beats.forEach((li, i) => {
        const to = i + 1 < from.length ? from[i + 1] : end();
        li.style.setProperty("--fill", Math.min(1, Math.max(0, (now - from[i]) / (to - from[i]))).toFixed(3));
        li.classList.toggle("now", now >= from[i] && now < to);
      });
      if (!how.paused) requestAnimationFrame(draw);
    };
    how.addEventListener("play", () => requestAnimationFrame(draw));
    how.addEventListener("seeked", draw);
    beats.forEach((li, i) => li.querySelector("button").addEventListener("click", () => {
      how.currentTime = from[i] + 0.01;
      if (paused) setPaused(false);
      else start(how);
    }));
    draw();
  }
})();
