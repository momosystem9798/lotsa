/* Filer som byggs i minnet till testerna av uppladdningen av flera manualer (#uppladdning). Inget skrivs på disk.
   Alla namn och uppgifter är påhittade. */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/* En sida är en lista med rader. En tom lista blir en sida utan text, som en skannad bild. dense ger små bokstäver, så
   att en sida rymmer lika mycket text som i en riktig manual. */
export async function pdfFile(name, pages, { dense = false } = {}) {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  for (const lines of pages) {
    const page = doc.addPage(dense ? [595, 842] : [420, 595]);
    if (!lines.length) page.drawRectangle({ x: 60, y: 200, width: 300, height: 200, color: rgb(0.8, 0.8, 0.8) });
    if (dense) lines.forEach((t, i) => { if (t) page.drawText(t, { x: 40, y: 800 - i * 13, size: 9, font }); });
    else lines.forEach((t, i) => page.drawText(t, { x: 40, y: 540 - i * 26, size: i === 0 ? 18 : 11, font }));
  }
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) };
}
export const textFile = (name, text) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
export const broken = name => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nfilen klipptes av under nedladdningen') });
/* En tom sida med lösenordet "hemligt". */
export const locked = name => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('JVBERi0xLjQKJb/3ov4KMSAwIG9iago8PCAvUGFnZXMgMiAwIFIgL1R5cGUgL0NhdGFsb2cgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL0NvdW50IDEgL0tpZHMgWyAzIDAgUiBdIC9UeXBlIC9QYWdlcyA+PgplbmRvYmoKMyAwIG9iago8PCAvQ29udGVudHMgNCAwIFIgL01lZGlhQm94IFsgMCAwIDIwMCAyMDAgXSAvUGFyZW50IDIgMCBSIC9SZXNvdXJjZXMgPDwgPj4gL1R5cGUgL1BhZ2UgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0xlbmd0aCAwID4+CnN0cmVhbQoKZW5kc3RyZWFtCmVuZG9iago1IDAgb2JqCjw8IC9GaWx0ZXIgL1N0YW5kYXJkIC9MZW5ndGggMTI4IC9PIDxlMzVkY2MyY2M1OTA4MzQzZWI2OWExZTUyOTRiYjZjZDhlMGQyOTFmNzdjMDhjNTUxMzBhMDE1OTVjODZmMzg2PiAvUCAtMTAyOCAvUiAzIC9VIDxiYTA2ODEzMTAyZGFmOWExZGFiNTJlN2RlZDJjODFhYTAwMjE0NDY5OTBiOWU0MTE0MDcxYTRkOTEwNDk4NGMxPiAvViAyID4+CmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDA2NCAwMDAwMCBuIAowMDAwMDAwMTIzIDAwMDAwIG4gCjAwMDAwMDAyMjkgMDAwMDAgbiAKMDAwMDAwMDI3OCAwMDAwMCBuIAp0cmFpbGVyIDw8IC9Sb290IDEgMCBSIC9TaXplIDYgL0lEIFs8NTZjYjI2MDI1ZTczMjBjNDUwZjdlZjlkOTJmNTgzNzI+PDU2Y2IyNjAyNWU3MzIwYzQ1MGY3ZWY5ZDkyZjU4MzcyPl0gL0VuY3J5cHQgNSAwIFIgPj4Kc3RhcnR4cmVmCjQ4OAolJUVPRgo=', 'base64') });

/* Sex filer som de kan se ut hos en MT-avdelning. En är trasig och en är skannad.
   flow: ny version till en enhet som har en manual. cardio: enheten finns men saknar manual. vac: samma sak på engelska
   som är skannad. x1: enheten finns inte i biblioteket. */
const SV = 'Den här bruksanvisningen är skriven för test. Läs den och följ stegen, eller kontakta medicinteknik vid fel.';
export const batchFiles = async () => [
  await pdfFile('Flow 300 bruksanvisning Rev E.pdf', [
    ['Demovia Flow 300', 'Bruksanvisning, Rev E', 'Utgiven 2026-05-20', 'Demovia Medical AB', SV],
    ['3 Uppstart', '1. Anslut nätkabeln och kontrollera att lampan lyser.', '2. Tryck på PÅ/AV och vänta på att pumpen är klar.', '3. Kontrollera att displayen visar SJÄLVTEST OK.'],
    ['5 Larm', 'E-07 LUFT I SLANG', 'Orsak: Luft har upptäckts i slangen.', 'Åtgärd: Öppna luckan och kontrollera slangen.', 'E-61 NÄTVERK SAKNAS', 'Orsak: Pumpen når inte nätverket.', 'Åtgärd: Kontakta medicinteknik.']]),
  broken('Trasig manual.pdf'),
  await pdfFile('cardio12_IFU_en.pdf', [
    ['Cardio 12', 'Exempla Care', 'Instructions for use', 'Version: 1.4', 'March 2024', 'Read these instructions before you use the device and keep them for the staff.'],
    ['2 Set-up', '1. Connect the power cord to the wall outlet and to the device.', '2. Press the ON key and wait for the self test.', '3. Check that the display is lit and that the battery is charged.']]),
  await pdfFile('Testpump_X1-bruksanvisning (1).pdf', [
    ['Testpump X1', 'Bruksanvisning Rev A', 'Utgiven 2025-06-01', 'Testbolaget AB', SV],
    ['3 Uppstart', '1. Anslut nätkabeln och kontrollera att lampan lyser.', '2. Tryck på START i två sekunder.', '3. Vänta på självtestet och kontrollera att displayen visar KLAR.'],
    []]),
  await pdfFile('skannad.pdf', [[], []]),
  await pdfFile('Vista M5 user manual.pdf', [
    ['Vista M5', 'Exempla Care', 'User manual, Rev 3.3', 'Issued 2026-01-15', 'Read this manual before you use the monitor and keep it for the staff of the ward.'],
    ['4 Alarms', 'T-112 SPO2 SENSOR OFF', 'Cause: The sensor is not attached to the monitor.', 'Action: Check the sensor and the cable, and attach it.']])
];

/* Körs i webbläsaren. Sidorna efter sidan at i nästa PDF väntar tills window.__openGate() anropas. Då vet testet att filen
   fortfarande läses, hur snabb datorn än är. window.__pdfPage är den sista sidan som har begärts. */
export function holdPdf(at) {
  let open, lib;
  const gate = new Promise(r => { open = r; });
  const wrap = v => v && Object.create(v, { getDocument: { value: src => {
    const task = v.getDocument(src);
    task.promise.then(doc => {
      const get = doc.getPage.bind(doc);
      doc.getPage = async n => { window.__pdfPage = n; if (n > at) await gate; return get(n); };
    }, () => { /* appen visar felet */ });
    return task;
  } } });
  lib = wrap(window.pdfjsLib);
  window.__openGate = open;
  Object.defineProperty(window, 'pdfjsLib', { configurable: true, get: () => lib, set: v => { lib = wrap(v); } });
}

/* En påhittad manual med så många sidor man vill, till mätningen (matning.mjs) och testerna av stora manualer. Varje sida
   har omkring 2 200 tecken: rubriker, stycken, numrerade steg och varningar, och ett kapitel med larmkoder i slutet.
   Samma antal sidor ger alltid samma text. Meningen i UNIK står på en egen rad på en enda sida, i mitten av manualen. */
export const UNIK = 'Partikelfiltret i kylfläkten byts var sjätte månad och märks med datum.';
const PARTS = 'nät,batteri,slang,filter,pump,display,sensor,larm,ventil,kabel,skydds,tryck,flödes,temperatur,kalibrerings,rengörings,service,vägg,golv,transport,kontroll,mät,drift,säkerhets,anslutnings,förlängnings,lås,luft,vatten,kyl'.split(',');
const ENDS = 'kabel:kabeln,modul:modulen,panel:panelen,lucka:luckan,ring:ringen,skruv:skruven,plats:platsen,enhet:enheten,knapp:knappen,meny:menyn,etikett:etiketten,station:stationen,koppling:kopplingen,krets:kretsen,spärr:spärren,tätning:tätningen,skala:skalan,list:listen,indikator:indikatorn,kontakt:kontakten,adapter:adaptern,brytare:brytaren,hållare:hållaren,givare:givaren,behållare:behållaren'.split(',').map(x => x.split(':'));
const DOES = 'kontrollera,anslut,lossa,rengör,montera,vrid,tryck in,lås,märk,byt,torka av,mät,justera,läs av,dokumentera,koppla från'.split(',');
const WHEN = 'före varje användning,efter transport,var tredje månad,när lampan lyser grönt,innan locket stängs,efter ett strömavbrott,när testet är klart,enligt avdelningens rutin,vid byte av plats,med torra händer'.split(',');
export function bigManual(n, name = 'Testpump B5') {
  let seed = 7;
  const rnd = k => { seed = (seed * 48271) % 2147483647; return seed % k; }, any = a => a[rnd(a.length)], up = s => s[0].toUpperCase() + s.slice(1);
  const part = () => any(PARTS) + any(ENDS)[0], the = () => any(PARTS) + any(ENDS)[1], step = () => `${up(any(DOES))} ${the()} ${any(WHEN)}.`;
  const say = () => any([() => `${up(the())} sitter bredvid ${the()} och ska vara hel och torr ${any(WHEN)}.`, () => `Läget för ${the()} visas som ${rnd(400) + 1},${rnd(10)} på ${the()}.`,
    () => `Om ${the()} inte svarar inom ${rnd(50) + 5} sekunder ska den ${any(['bytas', 'startas om', 'kontrolleras av medicinteknik'])}.`, () => `${step()} Använd aldrig ${the()} utan ${part()}.`])();
  const says = k => Array.from({ length: k }, say), wrap = t => t.match(/.{1,100}(?:\s|$)/g).map(x => x.trim());
  const pages = [[name, 'Bruksanvisning Rev C', 'Utgiven 2026-03-02', 'Testbolaget AB', '', ...wrap('Den här bruksanvisningen är skriven för test. Läs den och följ stegen, eller kontakta medicinteknik vid fel.')]];
  const alarms = Math.max(1, Math.round(n / 25)), mid = Math.round(n / 2);
  for (let i = 2; i <= n; i++) {
    const out = [], chapter = Math.ceil(i / 20), code = (i - n + alarms) * 10;
    if (i > n - alarms) {
      out.push(`${chapter}.${i} Larm och åtgärder`, '');
      for (let k = 0; k < 8; k++) out.push(`E-${code + k} ${part().toUpperCase()} SAKNAS (${any(['hög', 'medelhög', 'låg'])} prioritet)`, `Orsak: ${up(the())} har lossnat från ${the()}.`, 'Åtgärd:', `1. ${step()}`, `2. ${step()}`, `3. ${step()}`, '');
    } else {
      out.push(`${chapter}.${i} ${up(part())}`, '', ...wrap(says(6).join(' ')), ...(i === mid ? [UNIK] : []), '', 'Gör så här:');
      for (let k = 1; k <= 7; k++) out.push(`${k}. ${step()}`);
      out.push('', `VARNING: ${step()}`, '', ...wrap(says(6).join(' ')), '', `${chapter}.${i}.1 ${up(part())}`, ...wrap(says(7).join(' ')), '', ...wrap(says(5).join(' ')));
    }
    pages.push(out);
  }
  return pages;
}
