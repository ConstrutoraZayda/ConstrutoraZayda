# Zayda Construtora — Guia do Desenvolvedor

> Documento interno. Se você está abrindo este projeto pela primeira vez, leia do início ao fim antes de alterar qualquer coisa.

---

## Visão Geral

Site institucional da Zayda Construtora. Sem framework e sem dependências em runtime: HTML, CSS e JavaScript puros, hospedados no **GitHub Pages** e servidos via CDN.

É um site **multi-página**: cada `.html` da raiz é uma página publicada. Não existe roteamento client-side — a home já foi uma SPA, mas isso foi abandonado (veja [Navegação entre páginas](#navegação-entre-páginas)).

Para não repetir o mesmo bloco em todas as páginas, o projeto usa uma ideia parecida (de longe) com os templates do Django: **partials** — arquivos que começam com `_` — são encaixados nas páginas pelo build. Hoje existe um partial, o `_nav.html` (menu, dropdowns, menu mobile e véu de transição). Veja [Como as páginas são montadas](#como-as-páginas-são-montadas).

---

## Tecnologias

| Camada | Tecnologia | Por quê |
|--------|-----------|---------|
| Markup | HTML5 semântico | Sem dependências; controle total sobre o LCP |
| Estilos | CSS puro (`zayda-styles.css`) + critical CSS inline | Critical CSS inline elimina FOUC; external carrega async |
| Scripts | JavaScript puro (`zayda-app.js`), carregado com `defer` | Sem build em runtime; `defer` garante que não bloqueie parse |
| Imagens | **Cloudinary** | Transformações on-the-fly, CDN global, formato automático |
| Build | `build.mjs` (Node.js) | Aplica os partials, confere menu e sitemap, gera URLs limpas, remove CSS não usado (PurgeCSS) e minifica CSS (lightningcss) e JS (terser) |
| Cache | Service Worker (`sw.js`) | Stale-while-revalidate para CSS/JS; network-first para HTML |
| Fontes | Google Fonts (Cormorant Garamond) | Carregada async com `preload` + `onload` para não bloquear |

---

## Estrutura de Arquivos

```
/
├── index.html                  # Home — tem menu próprio (não recebe o _nav.html)
│
├── empreendimentos.html        # Listagem de empreendimentos (cards + filtros)
├── costa-verde.html            # Página de empreendimento
├── rua-lambari-carla.html      # ↑ mesma estrutura
├── [outros empreendimentos].html
│
├── blog.html                   # Listagem do blog (Zayda Journal)
├── artigo-luz.html             # Artigo do blog
├── artigo-[...].html           # ↑ mesma estrutura
│
├── expertise.html              # Quem somos
├── atendimento.html            # Contato, escritório, FAQ
├── carreira.html               # Trabalhe conosco
│
├── _nav.html                   # Partial: menu de todas as páginas (exceto a home)
│
├── zayda-app.js                # Toda a lógica do site (menu, transições, galeria, blog, formulário)
├── zayda-styles.css            # Todos os estilos (exceto critical CSS inline)
├── image-slot.js               # Utilitário de dev para placeholders de imagem — NÃO vai para produção
│
├── sw.js                       # Service Worker
├── sitemap.xml                 # Escrito à mão; o build confere se bate com as páginas
├── robots.txt
├── CNAME                       # Domínio customizado do GitHub Pages
├── favicon.* / apple-touch-icon.png
│
├── pages.mjs                   # Descobre as páginas e aplica os partials (usado pelo build e pelo nav-sync)
├── build.mjs                   # Script de build → dist/
├── nav-sync.mjs                # Aplica o _nav.html nos arquivos locais (só para pré-visualizar)
├── package.json
├── .github/workflows/deploy.yml
└── DEVELOPERS.md               # Este arquivo
```

---

## Como as Páginas São Montadas

### Quais arquivos viram página

O `pages.mjs` lista as páginas sozinho: **todo `.html` da raiz é publicado, exceto os que começam com `_`**. Não existe lista de páginas para manter.

O `_` serve para duas coisas:

| Arquivo | O que é |
|---------|---------|
| `_nav.html` | Partial — encaixado nas páginas pelo build, nunca publicado sozinho |
| `_casa-nova.html` | Rascunho — fica no repositório, mas não vai ao ar |

### O partial `_nav.html`

O menu de todas as páginas (exceto a home) vem do `_nav.html`. O `pages.mjs` procura o bloco do menu em cada página e o substitui pelo conteúdo do `_nav.html`. Isso acontece no build, então **o site publicado sempre tem o menu atual**, mesmo que o arquivo local esteja desatualizado.

Para ver o menu novo ao abrir os arquivos localmente, rode depois de editar o `_nav.html`:

```bash
node nav-sync.mjs
```

**Edite o menu sempre no `_nav.html`**, nunca dentro de uma página: a edição feita na página é sobrescrita no próximo build. Se o bloco do menu for alterado a ponto de o build não reconhecê-lo, o build para com erro.

### A home é uma exceção

O `index.html` **não recebe o `_nav.html`** — tem menu próprio, escrito à mão. Toda mudança no menu precisa ser feita **nos dois lugares**: `_nav.html` e `index.html`. Exemplo: a legenda "Portfólio Zayda · 12 empreendimentos" existe nos dois arquivos.

### O que ainda é copiado à mão

Só o menu é compartilhado. Estes blocos são **cópias em cada página** e precisam ser alterados arquivo por arquivo:

- o `<head>` (critical CSS inline, preloads, fontes, favicons);
- o formulário de contato (`#modal`), presente em todas as páginas;
- os scripts do início do `<body>` (flags de transição) e o `<script src="zayda-app.js">`.

Ao mudar um desses blocos, procure-o em todos os `.html` (ex.: busca por `id="modal"`) e confira que nenhuma página ficou para trás. Esses blocos são bons candidatos para virar novos partials, no mesmo esquema do `_nav.html`.

---

## Imagens — A Parte Mais Importante

Todo o site usa o **Cloudinary** para servir imagens. Entender como ele funciona é essencial para não introduzir regressões de performance.

### URL anatomy

```
https://res.cloudinary.com/dovqcebdt/image/upload/f_auto,q_auto,w_1200/v17.../public_id.jpg
                                                   └── transformações ──┘
```

**Transformações sempre separadas por vírgula, nunca por barra.**

```
✅ f_auto,q_auto,w_1200
❌ f_auto/q_auto/w_1200   ← URL inválida, imagem não carrega
```

### Parâmetros usados no projeto

| Parâmetro | O que faz |
|-----------|-----------|
| `f_auto` | Entrega o formato ideal para cada browser via header `Accept` (WebP ou JPEG — veja nota abaixo) |
| `q_auto` | Qualidade automática baseada no conteúdo da imagem |
| `w_1200` | Redimensiona para 1200px de largura (use conforme o contexto — ver tamanhos abaixo) |
| `c_scale` | Escala proporcional (sem crop) |
| `c_fill` | Preenche a área exata com crop inteligente |
| `f_avif` | Força entrega em AVIF (usado nas imagens hero — ver abaixo) |
| `f_webp` / `f_jpg` | Forçam formato específico (evite; prefira `f_auto`) |

### Por que `f_auto` às vezes entrega JPEG, não WebP

`f_auto` faz content negotiation via header `Accept` e analisa o conteúdo de cada imagem individualmente. Para algumas imagens, o Cloudinary determina que JPEG produz um arquivo genuinamente menor do que WebP — e entrega JPEG mesmo que o browser suporte WebP. **Isso é comportamento correto, não um bug.**

A extensão na URL (`.jpg`, `.webp`) não determina o formato entregue — o que conta é o parâmetro `f_`.

### Por que `f_auto` nunca entrega AVIF

O plano atual do Cloudinary não inclui AVIF na negociação automática do `f_auto`. AVIF é suportado quando explicitamente forçado (`f_avif`) e produz arquivos ~30–40% menores que JPEG na mesma qualidade. **Por isso, os heroes LCP usam `<picture>` com `<source type="image/avif">` explícito.**

### Tamanhos por contexto

| Contexto | Largura recomendada |
|----------|-------------------|
| Hero full-width (desktop) | `w_1200` |
| Hero full-width (mobile) | `w_800` |
| Galeria dinâmica (Cloudinary Resource List) | `w_1200` |
| Capa de artigo / card do blog | `w_1200` |
| Imagem de processo / coluna 50% em retina | `w_2000` (DPR 2×) |
| Thumbnail / nav preview | `w_400` |

---

## Estratégia AVIF nas Imagens Hero (LCP)

As imagens principais de cada página usam AVIF quando disponível, com fallback seguro.

### Páginas de empreendimento (`costa-verde.html`, etc.) — `<picture>`

```html
<picture>
  <source type="image/avif"
          srcset="https://res.cloudinary.com/.../f_avif,q_auto/v.../imagem.avif">
  <img src="https://res.cloudinary.com/.../q_auto,f_auto/v.../imagem.jpg"
       alt="Nome do projeto"
       width="1800" height="1200"
       style="width:100%;height:100%;object-fit:cover;display:block;"
       loading="eager" fetchpriority="high">
</picture>
```

O browser escolhe `<source>` na ordem declarada. Se suportar AVIF → usa AVIF. Caso contrário → `<img>` fallback com `f_auto` (WebP ou JPEG, o que for menor para aquela imagem).

### Home (`index.html`) — `image-set()` no CSS

O hero da home é um `background-image`. Para backgrounds, a API correta é `image-set()`:

```css
/* Browsers modernos — usa AVIF */
.hero-viewport {
  background-image:
    linear-gradient(rgba(0,0,0,.30), rgba(0,0,0,.50)),
    image-set(
      url('...f_avif,q_auto,w_1200...') type('image/avif'),
      url('...f_auto,q_auto,w_1200...')
    );
}

/* Browsers sem suporte a image-set() — usa url() simples */
@supports not (background-image: image-set(url('a.avif') type('image/avif'))) {
  .hero-viewport {
    background-image:
      linear-gradient(rgba(0,0,0,.30), rgba(0,0,0,.50)),
      url('...f_auto,q_auto,w_1200...');
  }
}
```

**Não coloque `url()` e `image-set()` em duas declarações sequenciais do mesmo seletor sem `@supports`.** O preload scanner do Chromium faz fetch especulativo de todos os `url()` que encontra no CSS, causando double-fetch desnecessário.

### Preload das imagens hero

Cada página de empreendimento tem um `<link rel="preload">` no `<head>` apontando para a versão AVIF:

```html
<link rel="preload" as="image"
      href="https://res.cloudinary.com/.../f_avif,q_auto/v.../imagem.avif"
      fetchpriority="high">
```

Isso alinha o preload com o que a maioria dos browsers (Chrome, Firefox, Safari 16.4+) vai de fato usar. Browsers sem suporte a AVIF ignoram o preload, mas ainda carregam corretamente o fallback `<img src>`.

### `fetchpriority` — use com critério

| Situação | Valor correto |
|----------|--------------|
| Imagem LCP (primeiro elemento visível, above the fold) | `fetchpriority="high"` |
| Qualquer imagem abaixo do fold | `loading="lazy"` (nunca `fetchpriority="high"`) |
| Imagem dentro de `display:none` | `loading="lazy"` — `display:none` **não** impede fetch eager |

### `<image-slot>` é só placeholder

`<image-slot>` é um placeholder usado durante o desenvolvimento, preenchido pelo `image-slot.js`. Esse script **é removido pelo build**, então em produção o slot aparece como uma área vazia. Antes de publicar, troque todo `<image-slot>` visível por um `<img>` do Cloudinary.

A exceção são as capas de vídeo do blog (veja [Adicionando um Artigo](#adicionando-um-artigo-ao-blog)), em que o JS substitui o slot por um `<video>`.

---

## Galeria Dinâmica (Cloudinary Resource List)

Cada empreendimento com galeria completa usa a **Cloudinary Resource List API**. A tag fica no `<body>` da página:

```html
<body data-cloudinary-tag="rua-wellington-borges">
```

Ao carregar a página, o `zayda-app.js` lê esse atributo e faz um `fetch` para:

```
https://res.cloudinary.com/dovqcebdt/image/list/{tag}.json
```

As fotos aparecem na seção `#empCloudSection` (que começa escondida e só é exibida se a tag tiver imagens). Se a página tiver células estáticas com a classe `img-awaiting-cloud`, elas também são preenchidas com as fotos da tag.

### Fotos fixadas no início

Para escolher quais fotos aparecem primeiro na galeria, declare-as antes do `zayda-app.js` (exemplo em `rua-lambari.html`):

```html
<script>window._empPinnedImgs = [
  'https://res.cloudinary.com/dovqcebdt/image/upload/q_auto,f_auto/v.../foto.jpg',
  ...
];</script>
```

As fixadas aparecem primeiro, e o restante da tag vem depois, sem repetir.

### Tamanho das imagens

A função `buildUrl` em `loadCloudinaryGallery()` define o tamanho de cada imagem da galeria:

```js
const buildUrl = r =>
  `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/f_auto,q_auto,w_1200/${r.public_id}`;
```

**Não remova o `w_1200`.** Sem ele, o Cloudinary entrega as fotos em resolução original (média de 3400px, ~1.3 MB cada). Com 70+ fotos por galeria, isso representa ~96 MB de payload em uma única página.

Para que a API funcione: acesse o painel do Cloudinary → Settings → Security → ative **"Resource List"**.

---

## Adicionando um Novo Empreendimento

### 1. Suba as fotos ao Cloudinary

Agrupe as fotos sob uma tag (ex.: `rua-nova`). A galeria dinâmica as puxa automaticamente.

### 2. Crie a página

Copie `rua-lambari-carla.html` e ajuste:
- `<title>`, `<meta name="description">`, Open Graph
- URL canônica (`<link rel="canonical">`)
- JSON-LD do empreendimento (`RealEstateListing` e `BreadcrumbList`)
- `<link rel="preload">` do hero (atualize o `public_id` e versão do Cloudinary)
- Hero `<picture>`: atualize os dois URLs (AVIF + fallback)
- Conteúdo da `<section class="emp-hero">`, `<section class="emp-specs">`, etc.
- `data-cloudinary-tag` no `<body>` (deve ser a tag do passo 1)

Não mexa no bloco do menu — ele vem do `_nav.html`.

### 3. Adicione o card em `empreendimentos.html`

Copie um `<a class="obra">` existente e ajuste os atributos usados pelos filtros:

```html
<a class="obra r" data-status="entregue" data-emp="rua-nova"
   data-local="Peixe Dourado I" data-tipo="2 quartos" href="rua-nova.html">
```

`data-status` aceita `lancamento`, `obra` ou `entregue` (os mesmos valores dos filtros no topo da página). No mesmo arquivo, adicione o empreendimento ao JSON-LD da listagem (`ItemList`), com a próxima `position`.

### 4. Atualize o menu (se for o caso)

O dropdown de empreendimentos mostra só uma seleção, não todos. Se o novo empreendimento entrar nele, ou se o total mudar, atualize **os dois menus**:
- `_nav.html` (depois rode `node nav-sync.mjs`);
- o menu próprio do `index.html`.

A legenda `data-default-caption="Portfólio Zayda · N empreendimentos"` existe nos dois.

### 5. Adicione a página ao `sitemap.xml`

O sitemap é escrito à mão por causa das imagens e títulos. Se faltar alguma página nele, o build para com erro.

---

## Adicionando um Artigo ao Blog

### 1. Crie a página

Copie o artigo mais recente (ex.: `artigo-arquitetura-democracia.html`) e ajuste título, descrição, Open Graph, canonical, JSON-LD (`BlogPosting`), capa e texto. O nome do arquivo segue o padrão `artigo-<slug>.html`.

### 2. Adicione o card em `blog.html`

Copie um `<a class="jn-post">` dentro de `#jnGrid`. O mais recente vai primeiro.

```html
<a class="jn-post r" href="artigo-novo.html"
   data-excerpt="Resumo de uma ou duas frases."
   data-cat="arquitetura">
```

`data-cat` precisa ser uma das categorias dos botões no topo da página: `arquitetura`, `tecnologia`, `mercado`, `bem-estar` ou `jardins-e-paisagismo`. O `data-excerpt` aparece quando o artigo é o destaque do dia (escolhido automaticamente, em rodízio).

Use um `<img>` do Cloudinary na imagem do card, não um `<image-slot>` (veja [`<image-slot>` é só placeholder](#image-slot-é-só-placeholder)).

### 3. Destaque na home (opcional)

A seção do Zayda Journal na home mostra uma seleção de artigos, escolhida à mão no `index.html`. Novos artigos **não entram nela sozinhos**.

### 4. Adicione ao `sitemap.xml`

Mesma regra dos empreendimentos: sem isso, o build para.

### Capa em vídeo (opcional)

Para usar vídeo como capa, suba o vídeo ao Cloudinary com uma tag e registre-o no fim do `zayda-app.js`:

```js
initBlogVideoCover('blog-video-tag', 'slot-blog-novo', 'slot-artigo-novo');
```

Os dois últimos argumentos são os `id` dos `<image-slot>` do card (em `blog.html`) e da capa (no artigo). O JS troca os slots pelo vídeo. Enquanto a tag não tiver vídeo, o slot continua lá, então dá para configurar antes de o vídeo existir.

---

## Build & Deploy

```bash
npm install          # instala lightningcss, purgecss e terser (devDependencies)
npm run build        # gera dist/
```

O deploy acontece via **GitHub Actions** a cada push na branch `master`: o Actions executa o build e publica `dist/` no GitHub Pages. **Nunca edite `dist/` manualmente** — ela é gerada a cada build (e está no `.gitignore`).

### O que o build faz

1. **Confere** que toda página tem o bloco do menu e que o `sitemap.xml` bate com as páginas publicadas. Se algo falhar, **para com erro e não publica nada** — o site continua no ar na versão anterior.
2. Aplica o `_nav.html` em todas as páginas, exceto a home.
3. Remove comentários HTML e a tag do `image-slot.js`.
4. Gera as URLs limpas (veja abaixo).
5. Injeta uma versão nova no `sw.js`.
6. Remove o CSS não usado (PurgeCSS) e minifica CSS e JS.
7. Copia `sitemap.xml`, `robots.txt`, `CNAME` e favicons, e cria o `.nojekyll` (sem ele, o GitHub Pages ignoraria arquivos com `_`).

Rode `npm run build` antes de dar push para ver os erros localmente.

### Pretty URLs

Os arquivos-fonte continuam simples (`empreendimentos.html`, `blog.html`, etc.) — você edita e faz link entre eles normalmente. O `build.mjs` transforma isso em URLs limpas na hora do build:

- `empreendimentos.html` → `dist/empreendimentos/index.html`, servido em `/empreendimentos/`.
- Todo `href="algo.html"` nas páginas (inclusive no `_nav.html`) é reescrito para `href="/algo/"`.
- `<link rel="canonical">`, `og:url` e URLs absolutas em JSON-LD são corrigidas para `https://zaydaconstrutora.com.br/algo/`.
- A URL antiga (`dist/empreendimentos.html`) continua existindo, mas como um stub de redirecionamento (meta-refresh + `canonical` + `noindex`) para não quebrar links externos e posições já indexadas no Google — GitHub Pages não suporta redirect 301 real.
- `index.html` é o único caso especial: fica em `dist/index.html` (raiz), porque a home já é servida em `/`.

**Não escreva `href="/algo/"` manualmente no código-fonte** — continue usando `href="algo.html"`. Toda página nova entra automaticamente nesse esquema.

### Renomeando uma página

Ao renomear uma página, adicione o par antigo → novo em `LEGACY_SLUGS`, no `build.mjs`:

```js
const LEGACY_SLUGS = { sobre: 'expertise' };
```

O build cria redirecionamentos de `/sobre/` e `/sobre.html` para `/expertise/`, preservando links e posição no Google. Lembre também de atualizar o `sitemap.xml` e os links que apontavam para o nome antigo — o build confere o sitemap, mas não os links.

---

## Service Worker

Estratégia por tipo de recurso:

| Tipo | Estratégia | Por quê |
|------|-----------|---------|
| HTML | Network-first | Garante que o usuário sempre receba a versão mais recente |
| CSS, JS, fontes | Stale-while-revalidate | Responde do cache imediatamente; atualiza em background |
| Imagens Cloudinary | Não interceptado (origem externa) | O Cloudinary tem CDN própria com headers de cache longos |

A versão do cache é trocada **automaticamente a cada build**: o `build.mjs` substitui `'zayda-v1'` no `sw.js` por `zayda-<timestamp>`. Não é preciso mudar a versão à mão — mas **não altere a string `'zayda-v1'` no `sw.js`**, senão o build deixa de encontrá-la e o cache para de ser renovado.

---

## Navegação Entre Páginas

O site é multi-página, mas a troca de página tem uma transição:

- O `zayda-app.js` intercepta cliques em links internos. Antes de trocar de página, um **véu** (`#veil`, definido no `_nav.html`) desce cobrindo a tela; depois o browser navega normalmente.
- A página de destino lê a flag `zayda-incoming-trans` no `sessionStorage` (script no início do `<body>`) e começa coberta, revelando o conteúdo ao carregar.
- Links com `data-link` (ex.: o logo) voltam para a home sem o véu e pulam a animação de entrada da home (flag `zayda-skip-intro`).
- Links externos, `mailto:`, `tel:`, âncoras (`#`) e `target="_blank"` não são interceptados.

> **Resquício da SPA:** o `zayda-app.js` ainda tem a constante `IS_SPA` e alguns `if (IS_SPA)`. Ela é sempre `false` (nenhuma página tem `.page`). Pode ser removida numa limpeza; não crie código novo que dependa dela.

---

## O Que Não Fazer

Estas são as armadilhas mais comuns — cada uma já causou um problema real neste projeto.

**Separador errado no Cloudinary**
```
❌ f_auto/q_auto/w_1200   → URL inválida
✅ f_auto,q_auto,w_1200   → correto
```

**`fetchpriority="high"` em imagem fora do viewport inicial**
Sinaliza ao browser para baixar aquela imagem antes das demais — incluindo antes do hero real. Resultado: LCP piora.

**`display:none` não impede fetch**
Um `<img loading="eager" fetchpriority="high">` dentro de um container `display:none` **ainda faz o download**. Use `loading="lazy"` em qualquer imagem que não seja imediatamente visível.

**Duas declarações `background-image` sequenciais (override pattern) sem `@supports`**
O preload scanner do Chromium faz fetch de todos os `url()` que encontra no CSS, mesmo os de declarações que serão descartadas pela cascata. Use `@supports not (...)` para isolar o fallback e evitar double-fetch.

**Galeria sem `w_` na `buildUrl`**
Sem largura definida, o Cloudinary entrega a imagem em resolução original. Com 70+ fotos, isso pode chegar a 100 MB de payload numa única sessão mobile.

**Usar `<image>` em vez de `<img>`**
`<image>` não é um elemento HTML válido. O browser ignora e a foto não aparece.

**Editar o menu dentro de uma página**
O build substitui o menu pelo `_nav.html`, e a edição se perde. Edite o `_nav.html` — e, se for o caso, o menu da home no `index.html`.

**Publicar com `<image-slot>` no lugar de foto**
O `image-slot.js` não vai para produção; o slot aparece vazio no site.

---

## Contas & Acessos

| Serviço | Onde fica |
|---------|-----------|
| Cloudinary | `res.cloudinary.com/dovqcebdt` — credenciais com o time |
| GitHub Pages | Repositório `ConstrutoraZayda` — branch `master` → `dist/` (via Actions) |
| Google Analytics / Search Console | Vinculado ao domínio `zaydaconstrutora.com.br` (ver `CNAME`) |

---

*Última atualização: 26 Novembro 2026*
