/* Lumi: fala com o site do Lumi usando o login que o aluno já tem neste Chrome. */
const DEFAULTS = { enabled: true, quizMinutes: 10, hideNative: true, lumiUrl: "https://lumi-english-ten.vercel.app" };

async function settings() {
  return { ...DEFAULTS, ...(await chrome.storage.sync.get(Object.keys(DEFAULTS))) };
}

async function saveWord(payload) {
  const { lumiUrl } = await settings();
  let res;
  try {
    res = await fetch(`${lumiUrl}/api/vocabulary`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, error: "Sem conexão com o Lumi. Verifique sua internet." };
  }
  const data = await res.json().catch(() => ({}));
  if (res.ok) return { ok: true, alreadySaved: Boolean(data.alreadySaved) };
  if (res.status === 401) return { ok: false, login: true, url: `${lumiUrl}/entrar`, error: "Entre no Lumi neste Chrome para salvar palavras." };
  if (res.status === 402) return { ok: false, url: `${lumiUrl}/planos`, error: data.error || "Assine o Lumi para salvar palavras." };
  return { ok: false, error: data.error || "Não foi possível salvar agora." };
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === "save") { saveWord(msg.payload).then(reply); return true; }
  if (msg?.type === "open") { settings().then(({ lumiUrl }) => chrome.tabs.create({ url: msg.url || `${lumiUrl}${msg.path || ""}` })); }
  return false;
});

chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.sync.get(Object.keys(DEFAULTS));
  await chrome.storage.sync.set({ ...DEFAULTS, ...current });
});
