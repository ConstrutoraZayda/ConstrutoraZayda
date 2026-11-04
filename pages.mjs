/**
 * O que build.mjs e nav-sync.mjs precisam saber em comum: quais páginas existem
 * e como aplicar o _nav.html nelas.
 */
import { readdirSync, readFileSync } from 'fs';

/* Toda página .html da raiz é publicada, exceto as que começam com "_"
   (partials como _nav.html e rascunhos como _casa-nova.html). */
export function listPages() {
  return readdirSync('.').filter(f => f.endsWith('.html') && !f.startsWith('_')).sort();
}

/* A home tem menu próprio — não recebe o _nav.html. */
export function listNavPages() {
  return listPages().filter(f => f !== 'index.html');
}

/* O Git no Windows pode trocar as quebras de linha por CRLF no computador local,
   e o NAV_RE só reconhece LF — por isso tudo é normalizado antes de comparar. */
const toLF = s => s.replace(/\r\n/g, '\n');

const NAV = toLF(readFileSync('_nav.html', 'utf8')).replace(/\n$/, '');

// Regex: captura o bloco nav completo — inclui prefetch e scripts opcionais antes do
// primeiro elemento, garantindo que re-runs não duplicam o script inline. Aceita tanto a
// ordem antiga (header primeiro, veil por último) quanto a atual (veil primeiro, cobrindo
// a tela antes do <header> ser parseado — evita flash de nav sem estilo).
const NAV_RE = /(?:(?:<link rel="prefetch" href="index\.html">|<script>[^<]*<\/script>|<!--[\s\S]*?-->)\n)*(?:<header class="nav" id="nav">[\s\S]*?<span class="veil-mark serif">Z<\/span>\n<\/div>|<div class="transition-veil" id="veil">[\s\S]*?<span>© 2026<\/span>\n  <\/div>\n<\/div>)/;

/* Devolve o HTML com o menu atualizado, ou null se o menu não foi encontrado na página. */
export function applyNav(html) {
  const src = toLF(html);
  return NAV_RE.test(src) ? src.replace(NAV_RE, () => NAV) : null;
}
