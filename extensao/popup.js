const DEFAULTS = { enabled: true, quizMinutes: 10, hideNative: true, lumiUrl: "https://lumi-english-ten.vercel.app" };
const $ = (id) => document.getElementById(id);
chrome.storage.sync.get(Object.keys(DEFAULTS)).then((s) => {
  const v = { ...DEFAULTS, ...s };
  $("enabled").checked = v.enabled;
  $("hideNative").checked = v.hideNative;
  $("quizMinutes").value = String(v.quizMinutes);
  $("lumiUrl").value = v.lumiUrl;
});
$("enabled").onchange = (e) => chrome.storage.sync.set({ enabled: e.target.checked });
$("hideNative").onchange = (e) => chrome.storage.sync.set({ hideNative: e.target.checked });
$("quizMinutes").onchange = (e) => chrome.storage.sync.set({ quizMinutes: Number(e.target.value) });
$("lumiUrl").onchange = (e) => {
  const url = e.target.value.trim().replace(/\/+$/, "");
  if (/^https?:\/\//.test(url)) chrome.storage.sync.set({ lumiUrl: url });
};
$("words").onclick = () => chrome.runtime.sendMessage({ type: "open", path: "/palavras" });
