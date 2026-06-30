// Shared helper: start each build's own static server as a child process.
// Used by launcher.js (keeps them running) and capture-thumbs.js (temporary).

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

function startBuildServers(builds, root, log = () => {}) {
  const children = [];
  for (const b of builds) {
    const dir = path.join(root, b.serverDir);
    const serverFile = path.join(dir, 'server.js');
    if (!fs.existsSync(serverFile)) {
      log(`  [skip] ${b.id}: server.js not found at ${serverFile}`);
      continue;
    }
    const child = spawn(process.execPath, ['server.js'], { cwd: dir });
    child.stdout.on('data', d => process.stdout.write(`  [${b.id}] ${d}`));
    child.stderr.on('data', d => process.stderr.write(`  [${b.id}] ${d}`));
    child.on('exit', code => log(`  [${b.id}] server exited (code ${code})`));
    children.push({ build: b, child });
    log(`  Started ${b.name.padEnd(16)} -> http://localhost:${b.port}/VI`);
  }
  return children;
}

module.exports = { startBuildServers };
