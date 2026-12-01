const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');

async function exportDatabase() {
  const outPath = path.resolve(__dirname, '../../ecommerce_db_dump.sql');
  const lines = [
    '-- LORA beauty MySQL Full Dump',
    `-- Generated at ${new Date().toISOString()}`,
    'SET FOREIGN_KEY_CHECKS = 0;',
    'SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";',
    'SET NAMES utf8mb4;',
    '',
  ];

  const [tables] = await pool.query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
  const tableNames = tables.map((r) => Object.values(r)[0]);
  let totalRows = 0;

  for (const table of tableNames) {
    const [createRows] = await pool.query(`SHOW CREATE TABLE \`${table}\``);
    const createSql = createRows[0]['Create Table'];

    lines.push(`DROP TABLE IF EXISTS \`${table}\`;`);
    lines.push(`${createSql};`);
    lines.push('');

    const [rows] = await pool.query(`SELECT * FROM \`${table}\``);
    if (rows.length > 0) {
      totalRows += rows.length;
      const cols = Object.keys(rows[0])
        .map((c) => `\`${c}\``)
        .join(', ');

      for (let i = 0; i < rows.length; i += 50) {
        const batch = rows.slice(i, i + 50);
        const vals = batch
          .map((row) => `(${Object.values(row).map((v) => pool.escape(v)).join(', ')})`)
          .join(',\n');
        lines.push(`INSERT INTO \`${table}\` (${cols}) VALUES\n${vals};`);
      }
      lines.push('');
    }
  }

  lines.push('SET FOREIGN_KEY_CHECKS = 1;');
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');

  const stats = fs.statSync(outPath);
  console.log(
    JSON.stringify({
      success: true,
      file: outPath,
      tables: tableNames.length,
      totalRows,
      sizeKB: Math.round(stats.size / 1024),
    })
  );
}

exportDatabase()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Export failed:', err);
    process.exit(1);
  });
