/* ===== Cleamu: start =====
   Körs sist i bygget (se build.mjs), när alla vyer och åtgärder i de andra filerna finns. */
(async function init() {
  hydrateDemo();
  curView = V[parseHash().name];
  route();
  await initCaps();
  await loadPrefs();
  startData(() => { route(); });
})();
