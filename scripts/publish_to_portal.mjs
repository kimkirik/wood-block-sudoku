import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes, pbkdf2Sync, createCipheriv, createDecipheriv, createHash } from 'node:crypto';

const portalRoot = '/Users/kimkirik/Documents/Codex/2026-10-10/pwd-https-kirik-apps-pages-dev/restored-kirik-apps-portal-source';
const projectRoot = '/Volumes/lucahdd/Antigravity/wood-block-sudoku';
const apkPath = '/Volumes/lucahdd/Antigravity/우드블럭스도쿠_v1.0.0.apk';
const password = Buffer.from('!kirik1004!', 'utf8');

// 1. 기존 apps.json 백업
const appsPath = path.join(portalRoot, 'apps.json');
const hostLinksPath = path.join(portalRoot, 'host-links.json');
const rawAppsJson = await fs.readFile(appsPath, 'utf8');
const rawHostLinksJson = await fs.readFile(hostLinksPath, 'utf8');
await fs.writeFile(path.join(projectRoot, 'apps.json.backup_before_wood_sudoku'), rawAppsJson);

// 2. 썸네일 복사 -> public/thumbs/wood-block-sudoku.jpg
const thumbSrc = path.join(projectRoot, 'public', 'thumb.jpg');
await fs.copyFile(thumbSrc, path.join(portalRoot, 'public', 'thumbs', 'wood-block-sudoku.jpg'));
try {
  await fs.copyFile(thumbSrc, path.join(portalRoot, 'thumbs', 'wood-block-sudoku.jpg'));
} catch {
  // ignore
}
console.log('Copied thumbnail wood-block-sudoku.jpg');

// 3. APK 암호화 패키징 (기존 포털 규격 AES-GCM + PBKDF2-SHA256 600,000회)
const salt = randomBytes(32);
const keyVersion = randomBytes(6).toString('hex');
const key = pbkdf2Sync(password, salt, 600000, 32, 'sha256');
password.fill(0);

const sha = (data) => createHash('sha256').update(data).digest('hex');

function seal(bytes, aad) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad));
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final(), cipher.getAuthTag()]);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(encrypted.subarray(-16));
  const restored = Buffer.concat([decipher.update(encrypted.subarray(0, -16)), decipher.final()]);
  if (!restored.equals(bytes)) throw new Error('Encrypted APK verification failed');
  return { iv: iv.toString('base64'), encrypted };
}

const apkBytes = await fs.readFile(apkPath);
const digest = sha(apkBytes);
const appId = 'wood-block-sudoku';
const id = `${appId}-0-${digest.slice(0, 12)}-${keyVersion}`;
const folder = `protected-apks/${id}`;
await fs.mkdir(path.join(portalRoot, 'public', folder), { recursive: true });

const probe = seal(Buffer.from('Kirik APK download v1'), `${id}:check`);
const chunkSize = 8 * 1024 * 1024;
const parts = [];

for (let start = 0, partIndex = 0; start < apkBytes.length; start += chunkSize, partIndex++) {
  const part = apkBytes.subarray(start, Math.min(start + chunkSize, apkBytes.length));
  const sealed = seal(part, `${id}:${partIndex}`);
  const relative = `${folder}/part-${partIndex}.bin`;
  await fs.writeFile(path.join(portalRoot, 'public', relative), sealed.encrypted);
  parts.push({ url: `/${relative}`, iv: sealed.iv, size_bytes: part.length, sha256: sha(part) });
}

const encryptedDownload = {
  id,
  version: 1,
  algorithm: 'AES-GCM',
  kdf: 'PBKDF2-SHA256',
  iterations: 600000,
  salt: salt.toString('base64'),
  check: {
    iv: probe.iv,
    ciphertext: probe.encrypted.toString('base64'),
  },
  filename: 'wood-block-sudoku-1.0.0.apk',
  label: 'Android APK 다운로드',
  platform: 'Android 8.0 이상',
  app_version: '1.0.0',
  size_bytes: apkBytes.length,
  sha256: digest,
  parts,
};

console.log('Encrypted APK created:', encryptedDownload.id);

// 4. apps.json에 wood-block-sudoku 카드 추가/업데이트
const apps = JSON.parse(rawAppsJson);
const existingIdx = apps.findIndex((a) => a.id === appId);

const newApp = {
  id: appId,
  title: '우드 블럭 스도쿠',
  category: 'game',
  description:
    '🪵 Block Crush! 스타일의 3D 입체 원목 9×9 우드 블럭 스도쿠! 가로줄·세로줄·3×3 구역을 채워 나무 파편 폭발과 콤보 쾌감을 즐기세요. 어르신을 위한 PC 큰 화면(클릭 배치 지원), 스마트폰 한 손 화면, 새 블럭 바꾸기 찬스 2회, 실시간 온라인 TOP 100 랭킹 탑재!',
  url: 'https://wood-block-sudoku.pages.dev/',
  status_label: '🪵 PC 큰화면 · 모바일 웹 · Android APK',
  emoji: '🪵',
  installable: true,
  downloads: [],
  encrypted_downloads: [encryptedDownload],
  download_note: 'PC용/모바일용 버튼으로 바로 플레이 · Android APK 다운로드는 비밀번호가 필요해요.',
  tags: [
    '우드블럭',
    '블럭스도쿠',
    '스도쿠',
    '퍼즐',
    '치매예방',
    '두뇌게임',
    'BlockCrush',
    '온라인랭킹',
    'PC용',
    '모바일',
  ],
  thumbnail: 'thumbs/wood-block-sudoku.jpg',
};

if (existingIdx >= 0) {
  apps[existingIdx] = newApp;
  console.log('Updated existing wood-block-sudoku card.');
} else {
  apps.unshift(newApp);
  console.log('Added new wood-block-sudoku card to apps catalog.');
}

await fs.writeFile(appsPath, JSON.stringify(apps, null, 2) + '\n');

// 5. host-links.json에 PC용 / 모바일용 링크 추가
const hostLinks = JSON.parse(rawHostLinksJson);
hostLinks.apps = hostLinks.apps || {};
hostLinks.apps[appId] = {
  pc: { url: 'https://wood-block-sudoku.pages.dev/pc.html' },
  mobile: { url: 'https://wood-block-sudoku.pages.dev/' },
};
await fs.writeFile(hostLinksPath, JSON.stringify(hostLinks, null, 2) + '\n');
console.log('Updated apps.json & host-links.json cleanly. Total apps:', apps.length);
