const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');
const iconSrc = path.join(root, 'assets', 'icon.png');
const iconDest = path.join(distDir, 'icon.png');
const indexPath = path.join(distDir, 'index.html');
const manifestPath = path.join(distDir, 'manifest.json');

if (!fs.existsSync(distDir) || !fs.existsSync(indexPath)) {
  console.error('dist/index.html not found. Run expo export --platform web first.');
  process.exit(1);
}

if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, iconDest);
}

const manifest = {
  name: 'Xtrack',
  short_name: 'Xtrack',
  description: 'Private offline-first expense, salary & EMI tracker',
  start_url: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#070709',
  theme_color: '#070709',
  icons: [
    {
      src: '/icon.png',
      sizes: '1024x1024',
      type: 'image/png',
      purpose: 'any maskable',
    },
  ],
};

fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

let html = fs.readFileSync(indexPath, 'utf8');

const pwaHeadTags = `
    <meta name="theme-color" content="#070709" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Xtrack" />
    <meta name="mobile-web-app-capable" content="yes" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" href="/icon.png" />
    <style>html, body { background-color: #070709; }</style>`;

if (!html.includes('apple-mobile-web-app-capable')) {
  html = html.replace('</head>', `${pwaHeadTags}\n  </head>`);
  fs.writeFileSync(indexPath, html);
}

console.log('PWA manifest and iOS/Android install tags added to dist/');
