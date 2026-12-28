// macOS VMP signing must happen before code signing.
const { vmpSign } = require('./vmp.cjs');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName === 'darwin') vmpSign(context.appOutDir);
};
