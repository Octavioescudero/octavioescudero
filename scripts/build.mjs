#!/usr/bin/env node
/**
 * Genera el sitio y el CV a partir de una sola fuente de datos.
 *
 * Entrada:  cv/cv.json (público) y cv/private.json (opcional, ignorado por git).
 * Salida:   public/index.html, public/proyectos.html, public/cv.html, public/CV.md, public/cv.pdf
 *           y, si existe cv/private.json, private/cv-completo.pdf con el teléfono.
 *
 * Sin dependencias: Node 18+ y Chrome o Edge instalados para el PDF.
 * Uso: node scripts/build.mjs [--sin-pdf]
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publico = join(raiz, 'public');
const privado = join(raiz, 'private');
const sinPdf = process.argv.includes('--sin-pdf');

const cv = JSON.parse(readFileSync(join(raiz, 'cv', 'cv.json'), 'utf8'));
const rutaPrivada = join(raiz, 'cv', 'private.json');
const datosPrivados = existsSync(rutaPrivada) ? JSON.parse(readFileSync(rutaPrivada, 'utf8')) : null;

/** Escapa texto para insertarlo en HTML. */
function esc(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Quita el protocolo de una URL para mostrarla. */
function corta(url) {
  return url.replace(/^https?:\/\/(www\.)?/, '');
}

/** Texto de la línea de educación, con la graduación prevista si está cargada. */
function notaEducacion(e) {
  return e.graduacionPrevista ? `${e.nota} · graduación prevista: ${e.graduacionPrevista}` : e.nota;
}

const externo = 'target="_blank" rel="noopener noreferrer"';

function encabezado(paginaActual) {
  const enlace = (href, texto, pagina) =>
    `<a href="${href}"${pagina === paginaActual ? ' aria-current="page"' : ''}>${texto}</a>`;
  const prefijo = paginaActual === 'inicio' ? '' : 'index.html';
  return `  <a class="skip-link" href="#contenido">Saltar al contenido</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="index.html" aria-label="Inicio — ${esc(cv.nombre)}">OE<span class="brand-dot">.</span></a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="nav-principal" aria-label="Abrir menú">
        <span></span><span></span><span></span>
      </button>
      <nav id="nav-principal" class="nav" aria-label="Navegación principal">
        ${enlace('index.html', 'Sobre mí', 'inicio')}
        ${enlace('proyectos.html', 'Casos', 'casos')}
        <a href="${prefijo}#experiencia">Experiencia</a>
        <a href="${prefijo}#contacto">Contacto</a>
      </nav>
    </div>
  </header>`;
}

function pie() {
  return `  <footer class="site-footer">
    <div class="container footer-inner">
      <p>© <span id="anio">${new Date().getFullYear()}</span> ${esc(cv.nombre)}</p>
      <p><a href="index.html">Sobre mí</a> · <a href="proyectos.html">Casos</a> · <a href="cv.pdf">CV en PDF</a></p>
    </div>
  </footer>
  <script src="script.js"></script>`;
}

function documento({ titulo, descripcion, cuerpo }) {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${esc(descripcion)}">
  <title>${esc(titulo)}</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
<!-- Generado por scripts/build.mjs desde cv/cv.json. No editar a mano. -->
${cuerpo}
</body>
</html>
`;
}

function paginaInicio() {
  const destacados = cv.destacados
    .map((d) => `            <div><dt>${esc(d.etiqueta)}</dt><dd>${esc(d.valor)}</dd></div>`)
    .join('\n');

  const experiencia = cv.experiencia
    .map(
      (x) => `          <article class="job">
            <div class="job-head">
              <h3>${esc(x.puesto)}</h3>
              <p class="job-company">${esc(x.empresa)} <span>· ${esc(x.ubicacion)}</span></p>
              <p class="job-period">${esc(x.desde)} — ${esc(x.hasta)}</p>
            </div>
            <ul>
${x.logros.map((l) => `              <li>${esc(l)}</li>`).join('\n')}
            </ul>
          </article>`
    )
    .join('\n');

  const educacion = cv.educacion
    .map(
      (e) => `          <article class="card">
            <h3>${esc(e.titulo)}</h3>
            <p class="card-sub">${esc(e.institucion)}</p>
            <p class="card-meta">${esc(e.periodo)} · ${esc(notaEducacion(e))}</p>
          </article>`
    )
    .join('\n');

  const habilidades = cv.habilidades
    .map(
      (h) => `          <div class="skill-group">
            <h3>${esc(h.grupo)}</h3>
            <ul class="tags">${h.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
          </div>`
    )
    .join('\n');

  const idiomas = cv.idiomas.map((i) => `${esc(i.idioma)} (${esc(i.nivel)})`).join(' · ');

  const cuerpo = `${encabezado('inicio')}

  <main id="contenido">
    <section class="hero">
      <div class="container hero-inner">
        <div class="hero-text">
          <p class="eyebrow">${esc(cv.ubicacion)}</p>
          <h1>${esc(cv.nombre)}</h1>
          <p class="hero-role">${esc(cv.titular)} <span aria-hidden="true">·</span> ${esc(cv.subtitular)}</p>
          <p class="hero-lead">${esc(cv.perfil)}</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="proyectos.html">Ver casos</a>
            <a class="btn btn-outline" href="cv.pdf" download="CV-Octavio-Escudero.pdf">Descargar CV (PDF)</a>
          </div>
          <ul class="social" aria-label="Enlaces externos">
            <li><a href="${esc(cv.github)}" ${externo}>GitHub</a></li>
            <li><a href="${esc(cv.linkedin)}" ${externo}>LinkedIn</a></li>
            <li><a href="mailto:${esc(cv.email)}">Email</a></li>
          </ul>
        </div>
        <aside class="hero-card" aria-label="Datos destacados">
          <dl>
${destacados}
          </dl>
        </aside>
      </div>
    </section>

    <section id="experiencia" class="section">
      <div class="container">
        <header class="section-head">
          <p class="eyebrow">Trayectoria</p>
          <h2>Experiencia</h2>
        </header>
        <div class="timeline">
${experiencia}
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <header class="section-head">
          <p class="eyebrow">Proyecto final</p>
          <h2>Tesis de grado</h2>
        </header>
        <article class="job">
          <div class="job-head">
            <h3>${esc(cv.tesis.titulo)}</h3>
            <p class="job-company">${esc(cv.tesis.institucion)} <span>· ${esc(cv.tesis.anio)} · ${esc(cv.tesis.metodologia)}</span></p>
          </div>
          <ul>
${cv.tesis.puntos.map((p) => `            <li>${esc(p)}</li>`).join('\n')}
          </ul>
        </article>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <header class="section-head">
          <p class="eyebrow">Formación</p>
          <h2>Educación</h2>
        </header>
        <div class="edu-grid">
${educacion}
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <header class="section-head">
          <p class="eyebrow">Herramientas</p>
          <h2>Habilidades</h2>
        </header>
        <div class="skills-grid">
${habilidades}
        </div>
      </div>
    </section>

    <section id="contacto" class="section">
      <div class="container contact-inner">
        <header class="section-head">
          <p class="eyebrow">Hablemos</p>
          <h2>Contacto</h2>
        </header>
        <p class="contact-lead">Si querés charlar sobre un proyecto, un rol o simplemente intercambiar ideas, escribime.</p>
        <ul class="contact-list">
          <li><span>Email</span><a href="mailto:${esc(cv.email)}">${esc(cv.email)}</a></li>
          <li><span>LinkedIn</span><a href="${esc(cv.linkedin)}" ${externo}>${esc(corta(cv.linkedin))}</a></li>
          <li><span>GitHub</span><a href="${esc(cv.github)}" ${externo}>${esc(corta(cv.github))}</a></li>
          <li><span>Ubicación</span><span>${esc(cv.ubicacion)}</span></li>
        </ul>
        <p class="idiomas"><strong>Idiomas:</strong> ${idiomas}</p>
      </div>
    </section>
  </main>

${pie()}`;

  return documento({
    titulo: `${cv.nombre} — ${cv.titular}`,
    descripcion: cv.descripcionMeta,
    cuerpo,
  });
}

function paginaCasos() {
  const filtros = [
    ['todos', 'Todos'],
    ['infra', 'Infra &amp; DevOps'],
    ['operaciones', 'Operaciones'],
    ['ia', 'IA aplicada'],
    ['backend', 'Desarrollo backend'],
    ['reporting', 'Reporting'],
    ['educativo', 'Educación'],
  ]
    .filter(([clave]) => clave === 'todos' || cv.casos.some((c) => c.categoria === clave))
    .map(
      ([clave, texto], i) =>
        `          <button class="filter${i === 0 ? ' is-active' : ''}" type="button" data-filter="${clave}" aria-pressed="${i === 0}">${texto}</button>`
    )
    .join('\n');

  const casos = cv.casos
    .map(
      (c) => `          <article class="project" data-categoria="${esc(c.categoria)}">
            <div class="project-top"><span class="project-kind">${esc(c.tipo)}</span><span class="project-scope">${esc(c.alcance)}</span></div>
            <h2>${esc(c.titulo)}</h2>
            <div class="case-detail"><h3>Contexto</h3><p>${esc(c.contexto)}</p></div>
            <div class="case-detail"><h3>Mi aporte</h3><p>${esc(c.aporte)}</p></div>
            <div class="case-detail"><h3>Resultado</h3><p>${esc(c.resultado)}</p></div>
            <ul class="tags">${c.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
          </article>`
    )
    .join('\n\n');

  const cuerpo = `${encabezado('casos')}

  <main id="contenido">
    <section class="hero hero-compact">
      <div class="container">
        <p class="eyebrow">Experiencia seleccionada</p>
        <h1>Casos de trabajo</h1>
        <p class="hero-lead">
          La mayoría de estos trabajos forman parte de sistemas corporativos privados. Resumo el
          contexto, mi aporte y el resultado sin publicar datos internos.
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="filters" role="group" aria-label="Filtrar casos por área">
${filtros}
        </div>

        <div class="projects" id="proyectos">
${casos}
        </div>
        <p class="projects-note" id="projects-note" hidden>No hay casos en esta categoría.</p>
      </div>
    </section>
  </main>

${pie()}`;

  return documento({
    titulo: `Casos de trabajo — ${cv.nombre}`,
    descripcion: `Casos de trabajo de ${cv.nombre}: servidores MCP, CI/CD, infraestructura híbrida, monitoreo, backend y reporting.`,
    cuerpo,
  });
}

/**
 * CV de una columna pensado para PDF y ATS: texto real, sin tablas, sin columnas,
 * sin íconos ni cajas, secciones con nombres estándar.
 */
function paginaImprimible(telefono) {
  const contacto = [
    esc(cv.ubicacion),
    `<a href="mailto:${esc(cv.email)}">${esc(cv.email)}</a>`,
    telefono ? `<a href="tel:${esc(telefono.href)}">${esc(telefono.texto)}</a>` : null,
    `<a href="${esc(cv.linkedin)}">${esc(corta(cv.linkedin))}</a>`,
    `<a href="${esc(cv.github)}">${esc(corta(cv.github))}</a>`,
  ]
    .filter(Boolean)
    .join(' · ');

  const experiencia = cv.experiencia
    .map(
      (x) => `<div class="item">
  <div class="fila"><h3>${esc(x.puesto)} — ${esc(x.empresa)}</h3><span>${esc(x.desde)} – ${esc(x.hasta)}</span></div>
  <p class="sub">${esc(x.ubicacion)}</p>
  <ul>${x.logros.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
</div>`
    )
    .join('\n');

  const educacion = cv.educacion
    .map(
      (e) => `<div class="item">
  <div class="fila"><h3>${esc(e.titulo)}</h3><span>${esc(e.periodo)}</span></div>
  <p class="sub">${esc(e.institucion)} · ${esc(notaEducacion(e))}</p>
</div>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>CV — ${esc(cv.nombre)}</title>
<style>
  @page { size: A4; margin: 1.1cm 1.4cm; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Calibri, Arial, sans-serif; color: #111; font-size: 9.6pt; line-height: 1.32; margin: 0 auto; max-width: 18cm; padding: 1rem; }
  @media print { body { padding: 0; max-width: none; } }
  a { color: inherit; text-decoration: none; }
  h1 { font-size: 20pt; margin: 0; letter-spacing: -0.01em; }
  .titular { font-size: 11.5pt; font-weight: 600; color: #0b5b55; margin: 0.1rem 0 0.3rem; }
  .contacto { margin: 0 0 0.6rem; color: #333; }
  h2 { font-size: 10.5pt; text-transform: uppercase; letter-spacing: 0.08em; color: #0b5b55; border-bottom: 1px solid #bbb; padding-bottom: 2px; margin: 0.7rem 0 0.35rem; }
  h3 { font-size: 10.5pt; margin: 0; }
  p { margin: 0 0 0.3rem; }
  .item { margin-bottom: 0.5rem; break-inside: avoid; }
  .fila { display: flex; justify-content: space-between; gap: 1rem; align-items: baseline; }
  .fila span { white-space: nowrap; color: #333; }
  .sub { color: #444; }
  ul { margin: 0.2rem 0 0; padding-left: 1.1rem; }
  li { margin-bottom: 0.18rem; }
  .skills p { margin-bottom: 0.15rem; }
</style>
</head>
<body>
<!-- Generado por scripts/build.mjs desde cv/cv.json. No editar a mano. -->
<header>
  <h1>${esc(cv.nombre)}</h1>
  <p class="titular">${esc(cv.titular)} · ${esc(cv.subtitular)}</p>
  <p class="contacto">${contacto}</p>
</header>

<h2>Perfil</h2>
<p>${esc(cv.perfil)}</p>

<h2>Experiencia</h2>
${experiencia}

<h2>Proyecto final de carrera</h2>
<div class="item">
  <div class="fila"><h3>${esc(cv.tesis.titulo)}</h3><span>${esc(cv.tesis.anio)}</span></div>
  <p class="sub">${esc(cv.tesis.institucion)} · ${esc(cv.tesis.metodologia)}</p>
  <ul>${cv.tesis.puntos.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
</div>

<h2>Educación</h2>
${educacion}

<h2>Habilidades</h2>
<div class="skills">
${cv.habilidades.map((h) => `<p><strong>${esc(h.grupo)}:</strong> ${h.items.map(esc).join(', ')}.</p>`).join('\n')}
</div>

<h2>Idiomas</h2>
<p>${cv.idiomas.map((i) => `<strong>${esc(i.idioma)}:</strong> ${esc(i.nivel)}`).join(' · ')}.</p>
</body>
</html>
`;
}

function markdown() {
  const l = [];
  l.push(`# ${cv.nombre}`, '', `**${cv.titular}** · ${cv.subtitular}`, '');
  l.push(`${cv.ubicacion} · ${cv.email}`, '', `- LinkedIn: ${cv.linkedin}`, `- GitHub: ${cv.github}`, '');
  l.push('## Perfil', '', cv.perfil, '');
  l.push('## Experiencia', '');
  for (const x of cv.experiencia) {
    l.push(`### ${x.puesto} — ${x.empresa}`, '', `*${x.ubicacion} · ${x.desde} — ${x.hasta}*`, '');
    for (const logro of x.logros) l.push(`- ${logro}`);
    l.push('');
  }
  l.push('## Proyecto final de carrera', '', `### ${cv.tesis.titulo}`, '');
  l.push(`*${cv.tesis.institucion} · ${cv.tesis.anio} · ${cv.tesis.metodologia}*`, '');
  for (const p of cv.tesis.puntos) l.push(`- ${p}`);
  l.push('', '## Educación', '');
  for (const e of cv.educacion) {
    l.push(`### ${e.titulo}`, '', `${e.institucion} · ${e.periodo} · ${notaEducacion(e)}`, '');
  }
  l.push('## Habilidades', '');
  for (const h of cv.habilidades) l.push(`- **${h.grupo}:** ${h.items.join(', ')}.`);
  l.push('', '## Idiomas', '');
  for (const i of cv.idiomas) l.push(`- **${i.idioma}:** ${i.nivel}.`);
  l.push('');
  return l.join('\n');
}

function buscarNavegador() {
  const candidatos = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  return candidatos.find((ruta) => existsSync(ruta));
}

function imprimirPdf(navegador, html, pdf) {
  const perfil = mkdtempSync(join(tmpdir(), 'cv-pdf-'));
  try {
    execFileSync(
      navegador,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-first-run',
        '--no-pdf-header-footer',
        `--user-data-dir=${perfil}`,
        `--print-to-pdf=${pdf}`,
        pathToFileURL(html).href,
      ],
      { stdio: 'ignore', timeout: 60000 }
    );
  } finally {
    rmSync(perfil, { recursive: true, force: true });
  }
  if (!existsSync(pdf)) throw new Error(`No se generó ${pdf}`);
}

function paginasPdf(pdf) {
  return (readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
}

// --- Generación ---
writeFileSync(join(publico, 'index.html'), paginaInicio());
writeFileSync(join(publico, 'proyectos.html'), paginaCasos());
writeFileSync(join(publico, 'cv.html'), paginaImprimible(null));
writeFileSync(join(publico, 'CV.md'), markdown());
console.log('HTML y Markdown generados en public/');

if (!sinPdf) {
  const navegador = buscarNavegador();
  if (!navegador) {
    console.error('No se encontró Chrome ni Edge. Definí CHROME_PATH o usá --sin-pdf.');
    process.exit(1);
  }
  const pdfPublico = join(publico, 'cv.pdf');
  imprimirPdf(navegador, join(publico, 'cv.html'), pdfPublico);
  console.log(`public/cv.pdf: ${paginasPdf(pdfPublico)} página(s)`);

  if (datosPrivados?.telefono) {
    mkdirSync(privado, { recursive: true });
    const htmlPrivado = join(privado, 'cv.html');
    writeFileSync(
      htmlPrivado,
      paginaImprimible({ texto: datosPrivados.telefono, href: datosPrivados.telefonoHref })
    );
    const pdfPrivado = join(privado, 'cv-completo.pdf');
    imprimirPdf(navegador, htmlPrivado, pdfPrivado);
    console.log(`private/cv-completo.pdf (con teléfono, no se publica): ${paginasPdf(pdfPrivado)} página(s)`);
  }
}
