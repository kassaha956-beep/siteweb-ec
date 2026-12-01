const fs = require('fs');
const path = require('path');
const { pool } = require('./db');

let citiesEnsuredPromise = null;

function parseInsertLine(line) {
  const idx = line.indexOf('VALUES (');
  if (idx === -1) return null;
  const inner = line.slice(idx + 8, line.lastIndexOf(');'));
  const fields = [];
  let i = 0;

  while (i < inner.length) {
    while (i < inner.length && (inner[i] === ' ' || inner[i] === ',')) i++;
    if (i >= inner.length) break;

    if (inner[i] === "'") {
      i++;
      let str = '';
      while (i < inner.length) {
        if (inner[i] === '\\' && i + 1 < inner.length) {
          str += inner[i + 1];
          i += 2;
        } else if (inner[i] === "'" && inner[i + 1] === "'") {
          str += "'";
          i += 2;
        } else if (
          inner[i] === "'" &&
          (i + 1 >= inner.length || inner[i + 1] === ',' || inner[i + 1] === ')')
        ) {
          i++;
          break;
        } else {
          str += inner[i];
          i++;
        }
      }
      fields.push(str.trim());
    } else {
      let numStr = '';
      while (i < inner.length && inner[i] !== ',') {
        numStr += inner[i];
        i++;
      }
      fields.push(parseInt(numStr.trim(), 10));
    }
  }

  return fields.length === 8 ? fields : null;
}

async function ensureAlgeriaCities() {
  if (citiesEnsuredPromise) return citiesEnsuredPromise;

  citiesEnsuredPromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`algeria_cities\` (
        \`id\` INT NOT NULL PRIMARY KEY,
        \`commune_name\` VARCHAR(255) NOT NULL,
        \`commune_name_ascii\` VARCHAR(255) NOT NULL,
        \`daira_name\` VARCHAR(255) NOT NULL,
        \`daira_name_ascii\` VARCHAR(255) NOT NULL,
        \`wilaya_code\` VARCHAR(4) NOT NULL,
        \`wilaya_name\` VARCHAR(255) NOT NULL,
        \`wilaya_name_ascii\` VARCHAR(255) NOT NULL,
        INDEX \`idx_algeria_cities_wilaya\` (\`wilaya_code\`, \`commune_name_ascii\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [countRows] = await pool.query('SELECT COUNT(*) AS cnt FROM algeria_cities');
    const currentCount = Number(countRows[0]?.cnt || 0);
    if (currentCount >= 1500) return;
    if (currentCount > 0) {
      await pool.query('TRUNCATE TABLE algeria_cities');
    }

    const sqlPath = path.join(__dirname, '../../../sql/algeria_cities.sql');
    if (!fs.existsSync(sqlPath)) return;

    const content = fs.readFileSync(sqlPath, 'utf8');
    const lines = content.split(/\r?\n/);
    const rows = [];

    for (const line of lines) {
      if (!line.startsWith('INSERT INTO algeria_cities')) continue;
      const parsed = parseInsertLine(line);
      if (parsed) rows.push(parsed);
    }

    const chunkSize = 250;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      await pool.query(
        `INSERT IGNORE INTO algeria_cities
         (id, commune_name, commune_name_ascii, daira_name, daira_name_ascii, wilaya_code, wilaya_name, wilaya_name_ascii)
         VALUES ?`,
        [chunk]
      );
    }
  })().catch((err) => {
    citiesEnsuredPromise = null;
    console.error('Algeria cities seed warning:', err.message);
  });

  return citiesEnsuredPromise;
}

module.exports = {
  ensureAlgeriaCities,
};
