const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = process.cwd();
const srcDir = path.join(root, 'src');
const autoDeploy = process.argv.includes('--deploy');

let timer = null;
let running = false;

function runStep(label, cmd) {
  console.log(`[watch-deploy] ${label}...`);
  execSync(cmd, { cwd: root, stdio: 'inherit', shell: 'powershell.exe' });
}

function runCycle(triggerFile) {
  if (running) return;
  running = true;
  console.log(`\n[watch-deploy] Change detected: ${triggerFile || 'manual'}`);
  try {
    runStep('Type check (tsc)', 'npx tsc --noEmit');
    runStep('Build (npm run build)', 'npm run build');
    console.log('[watch-deploy] Build PASSED.');
    if (autoDeploy) {
      runStep('Git stage & commit', 'git add -A && git commit -m "chore: auto-verified build"');
      runStep('Git push', 'git push origin main');
      runStep('Cloudflare deploy', 'npx wrangler deploy');
      console.log('[watch-deploy] Deployed to GitHub & Cloudflare.');
    } else {
      console.log('[watch-deploy] Ready. Run deploy command when approved.');
    }
  } catch (e) {
    console.error('[watch-deploy] Pipeline STOPPED due to error.');
  } finally {
    running = false;
  }
}

if (!fs.existsSync(srcDir)) {
  console.error('[watch-deploy] src/ directory not found.');
  process.exit(1);
}

console.log(`[watch-deploy] Watching ${srcDir} (autoDeploy=${autoDeploy})...`);
fs.watch(srcDir, { recursive: true }, (_event, filename) => {
  if (!filename || filename.endsWith('.d.ts')) return;
  clearTimeout(timer);
  timer = setTimeout(() => runCycle(filename), 800);
});
