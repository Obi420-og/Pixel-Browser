// Windows VMP signing must happen after code signing and after the exe metadata is written.
const { vmpSign } = require('./vmp.cjs');

exports.default = async function afterSign(context) {
  if (context.electronPlatformName === 'win32') vmpSign(context.appOutDir);
};
