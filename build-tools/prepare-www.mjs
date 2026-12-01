// Copies ONLY the public app files into www/ (admin files are never copied).
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

// Web files come from the website repository (downloaded into site/ by the workflow).
const SITE = process.env.SITE_DIR || 'site';

const FILES = [
  'index.html', 'index-app.js', 'raktiva-store.js', 'firebase-config.js',
  'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png'
];

rmSync('www', { recursive: true, force: true });
mkdirSync('www');

for (const file of FILES) {
  if (!existsSync(`${SITE}/${file}`)) {
    console.error(`ERROR: required file is missing in the website repository: ${file}`);
    process.exit(1);
  }
  copyFileSync(`${SITE}/${file}`, `www/${file}`);
}

// Runs only inside the Android app. The website files are not changed.
const nativeScript = `(function () {
  // Android back button: close popup -> go to previous/home screen -> exit app.
  var App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (!App) return;
  App.addListener('backButton', function () {
    var popups = document.querySelectorAll('.modalback.open');
    if (popups.length) {
      popups.forEach(function (m) { m.classList.remove('open'); });
      return;
    }
    var active = document.querySelector('.screen.active');
    var id = active ? active.id : 'home';
    if (id === 'home') { App.exitApp(); return; }
    if (id === 'notifications' || id === 'profile') {
      var panel = Array.prototype.find.call(
        document.querySelectorAll('.navitem[data-for]'),
        function (n) { return n.style.display !== 'none'; }
      );
      if (panel) { window.showScreen(panel.dataset.screen); return; }
    }
    window.showScreen('home');
  });
})();
`;
writeFileSync('www/native-app.js', nativeScript);

let html = readFileSync('www/index.html', 'utf8');

// Remove service worker registration (sw.js is not part of the app).
html = html.replace(/<script>(?:(?!<\/script>)[\s\S])*?serviceWorker(?:(?!<\/script>)[\s\S])*?\.register\(\s*["']sw\.js["'][\s\S]*?<\/script>/g, '');

if (!html.includes('</head>') || !html.includes('</body>')) {
  console.error('ERROR: index.html must contain </head> and </body>.');
  process.exit(1);
}
// Hide the "Install" button inside the app.
html = html.replace('</head>', () => '<style>#installBtn,#apkTop,#apkHome{display:none!important}</style>\n</head>');
const end = html.lastIndexOf('</body>');
html = html.slice(0, end) + '<script src="native-app.js"></script>\n' + html.slice(end);

writeFileSync('www/index.html', html);
console.log('www/ is ready:', [...FILES, 'native-app.js'].join(', '));
