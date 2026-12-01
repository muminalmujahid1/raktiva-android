// The app loads the live website (see capacitor.config.json), so website updates
// reach users automatically. www/ only holds the "no internet" page and the icon.
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

const SITE = process.env.SITE_DIR || 'site';
const LIVE_URL = 'https://muminalmujahid1.github.io/raktiva/';

rmSync('www', { recursive: true, force: true });
mkdirSync('www');

if (!existsSync(`${SITE}/icon-512.png`)) {
  console.error('ERROR: icon-512.png is missing in the website repository');
  process.exit(1);
}
copyFileSync(`${SITE}/icon-512.png`, 'www/icon-512.png');

const offline = `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>RAKTIVA</title>
<style>
body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;box-sizing:border-box;background:#0b1b3a;color:#fff;font-family:system-ui,sans-serif}
img{width:96px;height:96px;border-radius:22px}
h1{font-size:20px;margin:22px 0 6px}
p{margin:0;opacity:.8;line-height:1.7}
a{margin-top:24px;background:#d91025;color:#fff;text-decoration:none;font-weight:700;padding:13px 34px;border-radius:14px}
</style>
</head>
<body>
<img src="icon-512.png" alt="RAKTIVA">
<h1>সংযোগ পাওয়া যাচ্ছে না</h1>
<p>ইন্টারনেট চালু করে আবার চেষ্টা করুন।<br>Please check your internet connection.</p>
<a href="${LIVE_URL}">আবার চেষ্টা করুন</a>
<script>window.addEventListener('online',function(){location.replace('${LIVE_URL}')});</script>
</body>
</html>
`;
writeFileSync('www/offline.html', offline);
writeFileSync('www/index.html', offline); // Capacitor requires an index.html

console.log('www/ is ready (live website mode)');
