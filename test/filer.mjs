/* Filer som byggs i minnet till testerna av uppladdningen av flera manualer (#uppladdning). Inget skrivs på disk.
   Alla namn och uppgifter är påhittade. */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/* En sida är en lista med rader. En tom lista blir en sida utan text, som en skannad bild. */
export async function pdfFile(name, pages) {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  for (const lines of pages) {
    const page = doc.addPage([420, 595]);
    if (!lines.length) page.drawRectangle({ x: 60, y: 200, width: 300, height: 200, color: rgb(0.8, 0.8, 0.8) });
    lines.forEach((t, i) => page.drawText(t, { x: 40, y: 540 - i * 26, size: i === 0 ? 18 : 11, font }));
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
