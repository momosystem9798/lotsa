// Bygger en enda index.html av källfilerna i src/.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const read = p => readFileSync(join(src, p), 'utf8');
const safe = s => s.replace(/<\/script/gi, '<\\/script');

/* Filerna i src/js i den ordning de byggs ihop. En ny fil måste läggas till här. Bygget avbryts om
   listan och mappen inte stämmer, så att ingen fil glöms bort. 99-start.js startar appen och ska
   ligga sist. */
const FILES = [
  '00-standalone.js', '01-util.js', '02-store.js', '03-text.js', '04-ai.js', '05-ui.js', '06-staff.js',
  '07-admin.js', '08-files.js', '09-about-tour.js', '10-app.js', '11-courses.js', '12-report.js', '13-photo.js', '14-tickets.js',
  '15-demo.js', '16-batch.js', '99-start.js'
];
const onDisk = readdirSync(join(src, 'js')).filter(f => f.endsWith('.js')).sort();
const missing = onDisk.filter(f => !FILES.includes(f)), gone = FILES.filter(f => !onDisk.includes(f));
if (missing.length || gone.length) {
  console.error('build.mjs: fillistan stämmer inte med src/js.' + (missing.length ? ' Saknas i listan: ' + missing.join(', ') + '.' : '') + (gone.length ? ' Finns inte: ' + gone.join(', ') + '.' : ''));
  process.exit(1);
}
const js = FILES.map(f => read('js/' + f)).join('\n');
let html = read('index.html');
html = html.replace('/*__CSS__*/', () => read('styles.css'));
html = html.replace('/*__DEMO__*/', () => safe(read('demo.js')));
html = html.replace('/*__JS__*/', () => safe('(function(){\n' + js + '\n})();'));
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist', 'index.html'), html);
console.log('dist/index.html', (html.length / 1024).toFixed(1) + ' KiB');
