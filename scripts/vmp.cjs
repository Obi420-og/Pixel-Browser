// Widevine VMP signing with castLabs' EVS service (free account:
// `python3 -m castlabs_evs.account signup`). Without it Widevine still loads,
// but production services such as Netflix require a VMP signature.
// On macOS VMP signing must happen before code signing (afterPack); on Windows
// it must happen after code signing (afterSign).
const { execFileSync } = require('node:child_process');

const python = process.env.EVS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');

/** @param {string} appOutDir the folder holding Pixel.exe or Pixel.app */
exports.vmpSign = function vmpSign(appOutDir) {
  if (!process.env.EVS_ACCOUNT_NAME || !process.env.EVS_PASSWD) {
    if ((process.env.GITHUB_REF || '').startsWith('refs/tags/')) {
      throw new Error('EVS_ACCOUNT_NAME and EVS_PASSWD are required to VMP-sign tagged releases (Netflix/DRM needs a production Widevine signature).');
    }
    console.log('  • VMP signing skipped: EVS_ACCOUNT_NAME / EVS_PASSWD not set (development build; production Netflix needs VMP signing)');
    return;
  }
  // EVS reads these environment variables itself, so the password never goes on a command line.
  const env = { ...process.env, EVS_NO_ASK: '1' };
  const run = (...args) => execFileSync(python, ['-m', ...args], { stdio: 'inherit', env });
  run('castlabs_evs.account', 'reauth');
  run('castlabs_evs.vmp', 'sign-pkg', appOutDir);
  run('castlabs_evs.vmp', 'verify-pkg', appOutDir);
  console.log(`  • VMP signed and verified ${appOutDir}`);
};
