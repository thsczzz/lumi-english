/* Lumi: lê a legenda que o próprio player mostra e coloca as ferramentas de estudo por cima do vídeo. */
(() => {
  if (window.top !== window || window.__lumiLoaded) return;
  window.__lumiLoaded = true;
  const { tokenize, normalizeWord, cleanCaption, buildClozeQuiz } = window.LumiLib;

  const host = location.hostname;
  const SITE = host.includes("netflix") ? "netflix" : host.includes("youtube") ? "youtube" : "prime";
  // Onde cada player desenha a legenda
  const CAPTION_SELECTORS = {
    netflix: [".player-timedtext-text-container", ".player-timedtext"],
    prime: [".atvwebplayersdk-captions-text"],
    youtube: [".caption-visual-line", ".ytp-caption-segment"],
  };
  const NATIVE_HIDE_CSS = {
    netflix: ".player-timedtext{opacity:0!important}",
    prime: ".atvwebplayersdk-captions-overlay{opacity:0!important}",
    youtube: ".ytp-caption-window-container{opacity:0!important}",
  };

  let settings = { enabled: true, quizMinutes: 10, hideNative: true };
  let root = null; // shadow root
  let hostEl = null;
  let ui = {};
  let currentLine = "";
  let currentLineAt = 0;
  const history = []; // { text, played }
  let played = 0;
  let lastQuizPlayed = 0;
  let lastTick = null;
  let modalOpen = false;
  let resumeAfterModal = false;

  // ------------------------------------------------------------ Teclado
  // O player usa espaço, setas e letras como atalho. Quando o aluno digita no Lumi, o player não pode receber.
  for (const type of ["keydown", "keyup", "keypress"]) {
    window.addEventListener(type, (e) => {
      if (!hostEl) return;
      if (e.composedPath().includes(hostEl)) e.stopImmediatePropagation();
    }, true);
  }

  // ------------------------------------------------------------ Vídeo e legenda
  function findVideo() {
    let best = null;
    let area = 0;
    for (const v of document.querySelectorAll("video")) {
      const r = v.getBoundingClientRect();
      const a = r.width * r.height;
      if (a > area && v.readyState > 0) { best = v; area = a; }
    }
    return best;
  }

  function readCaption(video) {
    for (const sel of CAPTION_SELECTORS[SITE]) {
      const nodes = [...document.querySelectorAll(sel)];
      if (!nodes.length) continue;
      const text = nodes.map((n) => n.innerText || n.textContent || "").join("\n");
      if (text.trim()) return cleanCaption(text);
    }
    // Plano B: faixas de legenda nativas do <video>
    if (video?.textTracks) {
      for (const track of video.textTracks) {
        if (track.mode === "disabled" || !track.activeCues) continue;
        const text = [...track.activeCues].map((c) => c.text || "").join("\n");
        if (text.trim()) return cleanCaption(text.replace(/<[^>]+>/g, ""));
      }
    }
    return "";
  }

  // ------------------------------------------------------------ Interface (shadow DOM para não brigar com o CSS do site)
  const STYLE = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
    .bar { position: fixed; left: 50%; bottom: 13%; transform: translateX(-50%); z-index: 2147483646; max-width: min(92vw, 1100px);
      display: flex; flex-direction: column; align-items: center; gap: 6px; pointer-events: none; }
    .line { pointer-events: auto; background: rgba(0,0,0,.78); color: #fff; padding: 8px 16px; border-radius: 10px; text-align: center;
      font-size: clamp(18px, 2.4vw, 34px); font-weight: 600; line-height: 1.3; text-shadow: 0 1px 2px #000; }
    .line:empty { display: none; }
    .w { cursor: pointer; border-bottom: 2px dotted rgba(255,224,102,.75); border-radius: 3px; }
    .w:hover { background: #ffe066; color: #151a36; text-shadow: none; }
    .tools { pointer-events: auto; display: flex; gap: 6px; opacity: 0; transition: opacity .2s; }
    .bar:hover .tools, .bar.show .tools { opacity: 1; }
    .chip { display: inline-flex; align-items: center; gap: 6px; background: #151a36; color: #fff; border: 1px solid #ffffff30; border-radius: 999px;
      padding: 5px 12px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .chip:hover { background: #3a5bdc; }
    .chip img { width: 16px; height: 16px; }
    .toast { position: fixed; top: 20px; right: 20px; z-index: 2147483647; background: #151a36; color: #fff; padding: 10px 14px; border-radius: 10px;
      font-size: 14px; box-shadow: 4px 4px 0 #3a5bdc; }
    .backdrop { position: fixed; inset: 0; z-index: 2147483647; background: rgba(0,0,0,.55); display: flex; align-items: center; justify-content: center; padding: 16px; }
    .card { width: min(440px, 100%); max-height: 90vh; overflow: auto; background: #fffdf8; color: #151a36; border-radius: 16px; padding: 18px;
      box-shadow: 5px 5px 0 #151a36; font-size: 14px; }
    .card.wide { width: min(560px, 100%); }
    .kicker { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #3a5bdc; margin: 0; }
    h3 { margin: 2px 0 0; font-size: 26px; font-family: Georgia, serif; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
    .icon { background: none; border: 0; font-size: 18px; cursor: pointer; padding: 6px; border-radius: 8px; color: #555a74; }
    .icon:hover { background: #151a3410; color: #151a36; }
    .quote { margin-top: 12px; background: #f1ece0; border-radius: 12px; padding: 10px 12px; font-style: italic; }
    .links { display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
    .links a { font-size: 12px; color: #555a74; border: 1px solid #e3dccb; border-radius: 999px; padding: 3px 10px; text-decoration: none; }
    .links a:hover { color: #151a36; }
    label { display: block; margin-top: 12px; font-size: 12px; color: #868a9e; }
    input { width: 100%; margin-top: 4px; height: 40px; border: 1px solid #cbc1aa; border-radius: 10px; padding: 0 12px; font-size: 15px; color: #151a36; background: #fff; }
    input:focus { outline: 2px solid #3a5bdc55; border-color: #3a5bdc; }
    .btn { width: 100%; margin-top: 14px; height: 44px; border: 0; border-radius: 12px; background: #3a5bdc; color: #fff; font-size: 15px; font-weight: 600;
      cursor: pointer; box-shadow: 0 3px 0 #1f339a; }
    .btn:disabled { opacity: .5; cursor: default; }
    .btn.ghost { background: none; color: #555a74; box-shadow: none; width: auto; padding: 0 14px; }
    .msg { margin-top: 10px; font-size: 13px; }
    .msg a { color: #3a5bdc; font-weight: 600; }
    .cloze { margin-top: 12px; background: #f1ece0; border-radius: 12px; padding: 12px; font-size: 19px; }
    .blank { display: inline-block; min-width: 70px; border-bottom: 2px solid #151a3466; text-align: center; font-weight: 700; color: transparent; }
    .blank.ok { color: #13835a; border-color: #13835a; } .blank.bad { color: #d22b3c; border-color: #d22b3c; }
    .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
    .opt { height: 44px; border: 1px solid #cbc1aa; background: #fff; border-radius: 12px; font-size: 15px; font-weight: 600; cursor: pointer; color: #151a36; }
    .opt:hover:not(:disabled) { background: #f1ece0; }
    .opt.ok { border-color: #13835a; background: #13835a18; color: #13835a; } .opt.bad { border-color: #d22b3c; background: #d22b3c18; color: #d22b3c; }
    .row { display: flex; justify-content: space-between; align-items: center; margin-top: 14px; gap: 8px; }
    .row .btn { width: auto; padding: 0 20px; margin: 0; }
  `;

  function el(tag, attrs = {}, children = []) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null) n.setAttribute(k, v);
    }
    for (const c of [].concat(children)) if (c !== null && c !== undefined) n.append(c);
    return n;
  }

  function ensureUi() {
    if (hostEl) return;
    hostEl = el("div", { id: "lumi-english-root" });
    root = hostEl.attachShadow({ mode: "open" });
    root.append(el("style", {}, STYLE));
    ui.nativeCss = el("style");
    document.documentElement.append(ui.nativeCss);
    ui.line = el("div", { class: "line", lang: "en" });
    ui.tools = el("div", { class: "tools" }, [
      el("span", { class: "chip", title: "Lumi English" }, [el("img", { src: chrome.runtime.getURL("icons/icon32.png"), alt: "" }), "Lumi"]),
      el("button", { class: "chip", onclick: repeatLine, title: "Voltar e ouvir a fala de novo" }, "↺ Repetir fala"),
      el("button", { class: "chip", onclick: () => openQuiz(true), title: "Praticar agora com as falas recentes" }, "✎ Praticar agora"),
    ]);
    ui.bar = el("div", { class: "bar" }, [ui.line, ui.tools]);
    root.append(ui.bar);
    placeHost();
  }

  // Em tela cheia, só o elemento em tela cheia aparece: o Lumi vai junto.
  function placeHost() {
    if (!hostEl) return;
    const parent = document.fullscreenElement || document.body || document.documentElement;
    if (hostEl.parentNode !== parent) parent.append(hostEl);
  }
  document.addEventListener("fullscreenchange", placeHost);

  function applySettings() {
    if (!hostEl) return;
    const display = settings.enabled ? "" : "none";
    if (hostEl.style.display !== display) hostEl.style.display = display;
    const css = settings.enabled && settings.hideNative ? NATIVE_HIDE_CSS[SITE] : "";
    if (ui.nativeCss.textContent !== css) ui.nativeCss.textContent = css;
  }

  function renderLine(text) {
    ui.line.replaceChildren();
    text.split("\n").forEach((part, i) => {
      if (i) ui.line.append(el("br"));
      for (const tok of tokenize(part)) {
        if (!tok.word) { ui.line.append(tok.text); continue; }
        ui.line.append(el("span", { class: "w", onclick: (e) => { e.stopPropagation(); openWord(tok.text, text); } }, tok.text));
      }
    });
  }

  function toast(text, ms = 2600) {
    const t = el("div", { class: "toast" }, text);
    root.append(t);
    setTimeout(() => t.remove(), ms);
  }

  // ------------------------------------------------------------ Ações
  function pauseForModal() {
    const v = findVideo();
    resumeAfterModal = Boolean(v && !v.paused);
    v?.pause();
    modalOpen = true;
  }
  function closeModal(backdrop) {
    backdrop.remove();
    modalOpen = false;
    if (resumeAfterModal) findVideo()?.play().catch(() => {});
  }

  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.85;
    speechSynthesis.speak(u);
  }

  function repeatLine() {
    const v = findVideo();
    if (!v) return;
    if (SITE === "netflix") {
      // A Netflix não deixa mudar o tempo direto: usa o atalho dela (← volta 10 s).
      const target = document.querySelector(".watch-video, [data-uia='player']") || document.body;
      for (const type of ["keydown", "keyup"]) target.dispatchEvent(new KeyboardEvent(type, { key: "ArrowLeft", code: "ArrowLeft", keyCode: 37, which: 37, bubbles: true }));
      return;
    }
    v.currentTime = Math.max(0, (currentLineAt || v.currentTime - 3) - 0.4);
    v.play().catch(() => {});
  }

  function openWord(word, line) {
    pauseForModal();
    const flat = line.replace(/\n/g, " ");
    const term = el("input", { value: normalizeWord(word), maxlength: "80", lang: "en" });
    const meaning = el("input", { maxlength: "200", placeholder: "ex.: desistir" });
    const msg = el("div", { class: "msg" });
    const save = el("button", { class: "btn", disabled: "" }, "Salvar em Minhas palavras");
    const sync = () => { save.disabled = !term.value.trim() || !meaning.value.trim(); };
    term.addEventListener("input", sync);
    meaning.addEventListener("input", sync);
    const q = () => encodeURIComponent(term.value.trim() || word);
    const cambridge = el("a", { target: "_blank", rel: "noreferrer", href: "#" }, "Dicionário Cambridge ↗");
    const google = el("a", { target: "_blank", rel: "noreferrer", href: "#" }, "Google Tradutor ↗");
    const refreshLinks = () => {
      cambridge.href = `https://dictionary.cambridge.org/pt/dicionario/ingles-portugues/${q()}`;
      google.href = `https://translate.google.com/?sl=en&tl=pt&op=translate&text=${q()}`;
    };
    refreshLinks();
    term.addEventListener("input", refreshLinks);

    const backdrop = el("div", { class: "backdrop", onclick: (e) => { if (e.target === backdrop) closeModal(backdrop); } });
    const form = el("form", {
      onsubmit: async (e) => {
        e.preventDefault();
        if (save.disabled) return;
        save.disabled = true;
        save.textContent = "Salvando…";
        const res = await chrome.runtime.sendMessage({
          type: "save",
          payload: { term: term.value.trim().slice(0, 80), translation: meaning.value.trim().slice(0, 200), example_en: flat.slice(0, 300), source_video_id: null, source_quote: flat.slice(0, 400) },
        }).catch(() => ({ ok: false, error: "A extensão foi atualizada. Recarregue a página." }));
        if (res?.ok) {
          toast(res.alreadySaved ? "Essa palavra já estava salva" : `“${term.value.trim()}” salva no Lumi ✓`);
          closeModal(backdrop);
          return;
        }
        save.textContent = "Salvar em Minhas palavras";
        sync();
        msg.replaceChildren(res?.error || "Não foi possível salvar.");
        if (res?.url) msg.append(" ", el("a", { href: res.url, target: "_blank", rel: "noreferrer" }, res.login ? "Entrar no Lumi" : "Ver planos"));
      },
    }, [
      el("label", {}, ["Palavra ou expressão (pode completar, ex.: “give up”)", term]),
      el("label", {}, ["O que significa nesta cena? (com suas palavras)", meaning]),
      save, msg,
    ]);
    const card = el("div", { class: "card", role: "dialog" }, [
      el("div", { class: "head" }, [
        el("div", {}, [el("p", { class: "kicker" }, "Lumi · palavra da legenda"), el("h3", {}, word)]),
        el("div", {}, [
          el("button", { class: "icon", title: "Ouvir", onclick: () => speak(term.value || word) }, "🔊"),
          el("button", { class: "icon", title: "Fechar", onclick: () => closeModal(backdrop) }, "✕"),
        ]),
      ]),
      el("div", { class: "quote", lang: "en" }, [`“${flat}”`, " ", el("button", { class: "icon", title: "Ouvir a fala devagar", onclick: () => speak(flat) }, "🔊")]),
      el("div", { class: "links" }, [cambridge, google]),
      form,
    ]);
    backdrop.append(card);
    backdrop.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(backdrop); });
    root.append(backdrop);
    setTimeout(() => meaning.focus(), 30);
  }

  function openQuiz(manual) {
    const since = manual ? Math.max(0, played - 15 * 60) : lastQuizPlayed;
    const recent = history.filter((h) => h.played >= since).map((h) => h.text);
    lastQuizPlayed = played;
    const questions = buildClozeQuiz(recent, history.map((h) => h.text), 3, Math.round(played) + 7);
    if (!questions.length) {
      if (manual) toast("Assista mais um pouco com a legenda em inglês ligada para praticar.");
      return;
    }
    pauseForModal();
    let step = 0;
    let right = 0;
    const backdrop = el("div", { class: "backdrop" });
    const card = el("div", { class: "card wide", role: "dialog" });
    backdrop.append(card);
    root.append(backdrop);

    function render() {
      card.replaceChildren(el("p", { class: "kicker" }, "Lumi · pausa para praticar"));
      if (step >= questions.length) {
        card.append(
          el("h3", {}, `Você acertou ${right} de ${questions.length}`),
          el("p", {}, right === questions.length ? "Excelente! Seu ouvido está afiado." : "Dica: use “Repetir fala” e preste atenção nas palavras que escaparam."),
          el("button", { class: "btn", onclick: () => closeModal(backdrop) }, "Continuar assistindo"),
        );
        return;
      }
      const q = questions[step];
      const blank = el("span", { class: "blank" }, "____");
      const next = el("button", { class: "btn", disabled: "", onclick: () => { step++; render(); } }, step + 1 < questions.length ? "Próxima" : "Ver resultado");
      const opts = q.options.map((o) => el("button", {
        class: "opt", lang: "en",
        onclick: () => {
          const ok = o === q.answer;
          if (ok) right++;
          blank.textContent = q.answer;
          blank.classList.add(ok ? "ok" : "bad");
          for (const b of optsEl.children) {
            b.disabled = true;
            if (b.textContent === q.answer) b.classList.add("ok");
            else if (b.textContent === o) b.classList.add("bad");
          }
          next.disabled = false;
        },
      }, o));
      const optsEl = el("div", { class: "opts" }, opts);
      card.append(
        el("h3", { style: "font-size:21px" }, `Complete a fala (${step + 1}/${questions.length})`),
        el("div", { class: "cloze", lang: "en" }, [q.before, blank, q.after]),
        optsEl,
        el("div", { class: "row" }, [el("button", { class: "btn ghost", onclick: () => closeModal(backdrop) }, "Pular"), next]),
      );
    }
    render();
  }

  // ------------------------------------------------------------ Laço principal
  function tick() {
    if (!settings.enabled) return;
    const video = findVideo();
    if (!video) { if (ui.line) ui.line.replaceChildren(); return; }
    ensureUi();
    placeHost();
    const text = readCaption(video);
    if (text !== currentLine) {
      currentLine = text;
      if (text) {
        currentLineAt = video.currentTime;
        if (history[history.length - 1]?.text !== text) history.push({ text, played });
        if (history.length > 600) history.shift();
      }
      if (!modalOpen) renderLine(text);
    }
    // Tempo realmente reproduzido (pausas e pulos não contam)
    if (!video.paused && !video.ended && !modalOpen) {
      const t = video.currentTime;
      if (lastTick !== null) {
        const dt = t - lastTick;
        if (dt > 0 && dt < 1.5) played += dt;
      }
      lastTick = t;
      if (settings.quizMinutes > 0 && played - lastQuizPlayed >= settings.quizMinutes * 60) openQuiz(false);
    } else lastTick = null;
  }

  chrome.storage.sync.get(["enabled", "quizMinutes", "hideNative"]).then((s) => {
    settings = { ...settings, ...s };
    applySettings();
  });
  chrome.storage.onChanged.addListener((changes) => {
    for (const [k, { newValue }] of Object.entries(changes)) settings[k] = newValue;
    if (!settings.enabled && ui.line) ui.line.replaceChildren();
    applySettings();
  });

  setInterval(() => { tick(); applySettings(); }, 300);
})();
