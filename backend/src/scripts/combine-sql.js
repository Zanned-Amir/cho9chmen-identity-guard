const fs = require('fs');
const path = require('path');

const inputDir = path.join(__dirname, '..', 'database', 'sql');
const outputFile = path.join(__dirname, '..', 'combined.sql');

function getSqlFiles(dir) {
  let results = [];
  const items = fs.readdirSync(dir);

  for (const item of items) {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      results = results.concat(getSqlFiles(fullPath));
    } else if (item.endsWith('.sql')) {
      results.push(fullPath);
    }
  }

  return results.sort();
}

function combineSqlFiles() {
  const files = getSqlFiles(inputDir);

  if (files.length === 0) {
    console.log('No SQL files found.');
    return;
  }

  let output = '';

  for (const file of files) {
    const relativeName = path.relative(path.join(__dirname, '..'), file);
    const content = fs.readFileSync(file, 'utf8');

    output += `\n-- =====================================\n`;
    output += `-- FILE: ${relativeName}\n`;
    output += `-- =====================================\n`;
    output += content.trim() + '\n\n';
  }

  fs.writeFileSync(outputFile, output, 'utf8');
  console.log(`Combined ${files.length} SQL files into ${outputFile}`);
}

combineSqlFiles();
