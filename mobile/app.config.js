// google-services.json (Firebase, for Android push) stays out of git. Locally it is read from this folder;
// on EAS it comes from the file variable GOOGLE_SERVICES_JSON (eas env:create ... --type file).
const fs = require('node:fs');
const path = require('node:path');

module.exports = ({ config }) => {
  const firebase =
    process.env.GOOGLE_SERVICES_JSON ??
    (fs.existsSync(path.join(__dirname, 'google-services.json')) ? './google-services.json' : null);
  return {
    ...config,
    android: { ...config.android, ...(firebase ? { googleServicesFile: firebase } : {}) },
  };
};
