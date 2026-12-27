/* ===== Cleamu: start =====
   Körs sist i bygget (se build.mjs), när alla vyer och åtgärder i de andra filerna finns. */
(async function init() {
  const demo = takeDemoLink(); /* länkarna #demo och #demo-en, se 15-demo.js */
  /* Språket läses direkt ur webblagringen, så att sidan inte först visas på fel språk. */
  try { S.prefs.lang = (JSON.parse(localStorage.getItem('lotsa-prefs') || 'null') || {}).lang || ''; } catch (e) { /* utan webblagring gäller webbläsarens språk */ }
  useLang((demo && demo.lang) || myLang());
  curView = V[parseHash().name];
  route();
  await initCaps();
  await loadPrefs();
  if (!(demo && demo.lang) && myLang() !== I18N.code) useLang(myLang());
  startData(() => { route(); if (demo) startDemo(demo.lang); });
})();
