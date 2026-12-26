/* ===== Cleamu: start =====
   Körs sist i bygget (se build.mjs), när alla vyer och åtgärder i de andra filerna finns. */
(async function init() {
  hydrateDemo();
  const demo = takeDemoLink(); /* länken #demo, se 15-demo.js */
  curView = V[parseHash().name];
  route();
  await initCaps();
  await loadPrefs();
  startData(() => { route(); if (demo) ACT.demo(); });
})();
