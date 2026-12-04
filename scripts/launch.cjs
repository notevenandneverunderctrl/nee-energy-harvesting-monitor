// Windows launcher: no PowerShell scripts or execution-policy changes required.
const {spawn} = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');
const port = Number(process.env.PORT || 8787);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  console.error('Invalid PORT. Choose an integer from 1024 to 65535.');
  process.exit(1);
}
const url = `http://127.0.0.1:${port}`;
const smoke = process.argv.includes('--smoke-test');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let child;
async function healthy() {
  try {
    const response = await fetch(url + '/api/health', {signal: AbortSignal.timeout(800)});
    const result = await response.json();
    return response.ok && result.ok && result.protocol_version === 1;
  } catch { return false; }
}
function openBrowser() {
  if (smoke || process.env.KINETIC_NO_BROWSER === '1') return;
  const browser = spawn('explorer.exe', [url], {stdio: 'ignore', windowsHide: true, detached: true});
  browser.on('error', () => console.log('Open this address in your browser: ' + url));
  browser.unref();
}
async function stop() {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([new Promise(resolve => child.once('exit', resolve)), wait(5000)]);
}
async function main() {
  if (await healthy()) {
    console.log('The monitor is already running: ' + url);
    openBrowser();
    return;
  }
  if (!fs.existsSync(path.join(root, 'website', 'dist', 'index.html'))) {
    throw Error('The dashboard build is missing. See README.md for setup instructions.');
  }
  console.log('Starting Kinetic Energy Monitor...');
  console.log('Keep this window open. Press Ctrl+C to stop.');
  child = spawn(process.execPath, ['--import', 'tsx', 'server/src/index.ts'], {
    cwd: root, env: process.env, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true
  });
  let spawnError;
  child.once('error', error => { spawnError = error; });
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (spawnError) throw spawnError;
    if (child.exitCode !== null || child.signalCode !== null) throw Error('The server exited. Read the error above.');
    if (await healthy()) { ready = true; break; }
    await wait(250);
  }
  if (!ready) throw Error('The server did not become ready. Check the error above and whether the port is in use.');
  console.log('Dashboard ready: ' + url);
  if (smoke) {
    const response = await fetch(url);
    if (!response.ok || !(await response.text()).includes('Kinetic Energy Harvesting')) {
      throw Error('The dashboard page could not be loaded.');
    }
    console.log('Launcher smoke test PASSED: server and dashboard respond.');
    await stop();
    return;
  }
  openBrowser();
  await new Promise(resolve => child.once('exit', resolve));
  if (child.exitCode) process.exitCode = child.exitCode;
}
process.once('SIGINT', () => { void stop().then(() => process.exit(0)); });
process.once('SIGTERM', () => { void stop().then(() => process.exit(0)); });
main().catch(async error => {
  console.error('\nCould not start the monitor: ' + error.message);
  await stop();
  process.exitCode = 1;
});
