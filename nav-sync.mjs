/**
 * Sincroniza _nav.html em todas as páginas não-home.
 *
 * O build já aplica o menu nas páginas publicadas — este script serve para
 * ver o menu novo ao abrir os arquivos localmente. Execute após editar _nav.html:
 *   node nav-sync.mjs
 */
import { readFileSync, writeFileSync } from 'fs';
import { listNavPages, applyNav } from './pages.mjs';

const missing = [];
let changed = 0;
for (const file of listNavPages()) {
  const out = applyNav(readFileSync(file, 'utf8'));
  if (out === null) {
    missing.push(file);
    continue;
  }
  writeFileSync(file, out, 'utf8');
  changed++;
  console.log(`✓ ${file}`);
}
console.log(`\n${changed} arquivos atualizados.`);

if (missing.length) {
  console.error(`\nMenu não encontrado em: ${missing.join(', ')}`);
  process.exit(1);
}
