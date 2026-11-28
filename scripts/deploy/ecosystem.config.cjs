/**
 * PM2 for cho9chmen.tech. Runs under the `cho9chmen` Linux user, so it is a
 * separate PM2 daemon from the other sites on this server (theirs belongs to
 * `ubuntu`): `pm2 ls` as one user never shows or restarts the other's apps.
 *
 *   pm2 start scripts/deploy/ecosystem.config.cjs && pm2 save
 *
 * Ports 3110 / 4110: 3000, 3001, 4000 and 4001 are taken on this server.
 * .cjs because PM2 loads this file with require().
 */
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');

module.exports = {
  apps: [
    {
      name: 'cho9chmen-api',
      cwd: path.join(ROOT, 'backend'),
      script: 'dist/main.js',
      // One instance: BullMQ workers would run each job twice in cluster mode.
      exec_mode: 'fork',
      instances: 1,
      env: { NODE_ENV: 'production', PORT: 3110 },
      max_memory_restart: '512M',
      error_file: path.join(ROOT, 'logs/api.error.log'),
      out_file: path.join(ROOT, 'logs/api.out.log'),
      merge_logs: true,
      time: true,
    },
    {
      name: 'cho9chmen-web',
      cwd: path.join(ROOT, 'frontend'),
      script: 'node_modules/.bin/react-router-serve',
      args: './build/server/index.js',
      // On Linux the .bin entry is a symlink to a Node script, not a shell wrapper.
      interpreter: 'node',
      exec_mode: 'fork',
      instances: 1,
      env: { NODE_ENV: 'production', PORT: 4110 },
      max_memory_restart: '512M',
      error_file: path.join(ROOT, 'logs/web.error.log'),
      out_file: path.join(ROOT, 'logs/web.out.log'),
      merge_logs: true,
      time: true,
    },
  ],
};
