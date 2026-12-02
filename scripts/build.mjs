#!/usr/bin/env node
/**
 * Genera el sitio y el CV, en español y en inglés, desde una sola fuente por idioma.
 *
 * Entrada:  cv/cv.json (es), cv/cv.en.json (en) y cv/private.json (opcional, ignorado por git).
 * Salida:   public/            → index.html, proyectos.html, cv.html, CV.md, cv.pdf   (español)
 *           public/en/         → index.html, projects.html,  cv.html, CV.md, cv.pdf   (inglés)
 *           private/           → CV con teléfono por idioma, si existe cv/private.json,
 *                                y un PDF por cada variante de cv/variantes/*.json
 *
 * Sin dependencias: Node 18+ y Chrome o Edge instalados para el PDF.
 * Uso: node scripts/build.mjs [--sin-pdf]
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const SITIO = 'https://octavio-escudero.pages.dev';
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publico = join(raiz, 'public');
const privado = join(raiz, 'private');
const sinPdf = process.argv.includes('--sin-pdf');

const rutaPrivada = join(raiz, 'cv', 'private.json');
const datosPrivados = existsSync(rutaPrivada) ? JSON.parse(readFileSync(rutaPrivada, 'utf8')) : null;

/** Textos de interfaz y rutas por idioma. `dir` es la carpeta dentro de public/. */
const IDIOMAS = {
  es: {
    datos: 'cv.json',
    dir: '',
    casos: 'proyectos.html',
    pdfDescarga: 'CV-Octavio-Escudero.pdf',
    pdfPrivado: 'cv-completo.pdf',
    ui: {
      saltar: 'Saltar al contenido',
      inicio: 'Inicio',
      abrirMenu: 'Abrir menú',
      navPrincipal: 'Navegación principal',
      sobreMi: 'Sobre mí',
      casos: 'Casos',
      experiencia: 'Experiencia',
      contacto: 'Contacto',
      otroIdioma: 'English',
      verCasos: 'Ver casos',
      descargarCv: 'Descargar CV (PDF)',
      cvPdf: 'CV en PDF',
      enlacesExternos: 'Enlaces externos',
      datosDestacados: 'Datos destacados',
      trayectoria: 'Trayectoria',
      proyectoFinal: 'Proyecto final',
      tesis: 'Tesis de grado',
      formacion: 'Formación',
      educacion: 'Educación',
      herramientas: 'Herramientas',
      habilidades: 'Habilidades',
      hablemos: 'Hablemos',
      contactoLead: 'Si querés charlar sobre un proyecto, un rol o simplemente intercambiar ideas, escribime.',
      ubicacion: 'Ubicación',
      idiomas: 'Idiomas',
      seleccion: 'Experiencia seleccionada',
      tituloCasos: 'Casos de trabajo',
      introCasos:
        'La mayoría de estos trabajos forman parte de sistemas corporativos privados. Resumo el contexto, mi aporte y el resultado sin publicar datos internos.',
      descCasos: (n) => `Casos de trabajo de ${n}: automatización con IA, CI/CD, infraestructura híbrida, monitoreo, backend y reporting.`,
      filtrarCasos: 'Filtrar casos por área',
      sinCasos: 'No hay casos en esta categoría.',
      contexto: 'Contexto',
      aporte: 'Mi aporte',
      resultado: 'Resultado',
      filtros: {
        todos: 'Todos',
        infra: 'Infra &amp; DevOps',
        operaciones: 'Operaciones',
        ia: 'IA aplicada',
        backend: 'Desarrollo backend',
        reporting: 'Reporting',
        educativo: 'Educación',
      },
      perfil: 'Perfil',
      proyectoFinalCarrera: 'Proyecto final de carrera',
      graduacion: 'graduación prevista',
    },
  },
  en: {
    datos: 'cv.en.json',
    dir: 'en',
    casos: 'projects.html',
    pdfDescarga: 'Resume-Octavio-Escudero.pdf',
    pdfPrivado: 'cv-complete-en.pdf',
    ui: {
      saltar: 'Skip to content',
      inicio: 'Home',
      abrirMenu: 'Open menu',
      navPrincipal: 'Main navigation',
      sobreMi: 'About',
      casos: 'Case studies',
      experiencia: 'Experience',
      contacto: 'Contact',
      otroIdioma: 'Español',
      verCasos: 'View case studies',
      descargarCv: 'Download resume (PDF)',
      cvPdf: 'Resume (PDF)',
      enlacesExternos: 'External links',
      datosDestacados: 'Highlights',
      trayectoria: 'Career',
      proyectoFinal: 'Capstone',
      tesis: 'Capstone project',
      formacion: 'Background',
      educacion: 'Education',
      herramientas: 'Toolbox',
      habilidades: 'Skills',
      hablemos: "Let's talk",
      contactoLead: "If you'd like to talk about a project, a role or just exchange ideas, drop me a line.",
      ubicacion: 'Location',
      idiomas: 'Languages',
      seleccion: 'Selected work',
      tituloCasos: 'Case studies',
      introCasos:
        'Most of this work is part of private corporate systems. I summarize the context, my contribution and the outcome without disclosing internal data.',
      descCasos: (n) => `Case studies by ${n}: AI automation, CI/CD, hybrid infrastructure, monitoring, backend and reporting.`,
      filtrarCasos: 'Filter case studies by area',
      sinCasos: 'No case studies in this category.',
      contexto: 'Context',
      aporte: 'My contribution',
      resultado: 'Outcome',
      filtros: {
        todos: 'All',
        infra: 'Infra &amp; DevOps',
        operaciones: 'Operations',
        ia: 'Applied AI',
        backend: 'Backend development',
        reporting: 'Reporting',
        educativo: 'Education',
      },
      perfil: 'Summary',
      proyectoFinalCarrera: 'Capstone project',
      graduacion: 'expected graduation',
    },
  },
};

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

const externo = 'target="_blank" rel="noopener noreferrer"';

/** URL absoluta de una página del sitio. `index.html` se publica como la carpeta. */
function urlAbsoluta(cfg, archivo) {
  const ruta = archivo === 'index.html' ? '' : archivo.replace(/\.html$/, '');
  return `${SITIO}/${cfg.dir ? `${cfg.dir}/` : ''}${ruta}`;
}

/** Ruta relativa desde una página de `desde` hacia un archivo de `hacia`. */
function rutaRelativa(desde, hacia, archivo) {
  if (desde.dir === hacia.dir) return archivo;
  const subir = desde.dir ? '../' : '';
  return `${subir}${hacia.dir ? `${hacia.dir}/` : ''}${archivo}`;
}

function generarIdioma(lang, variante = null) {
  const cfg = IDIOMAS[lang];
  const otroLang = lang === 'es' ? 'en' : 'es';
  const otro = IDIOMAS[otroLang];
  const t = cfg.ui;
  const cv = { ...JSON.parse(readFileSync(join(raiz, 'cv', cfg.datos), 'utf8')), ...(variante?.cambios ?? {}) };
  const assets = cfg.dir ? '../' : '';
  const salida = cfg.dir ? join(publico, cfg.dir) : publico;
  mkdirSync(salida, { recursive: true });

  const notaEducacion = (e) => (e.graduacionPrevista ? `${e.nota} · ${t.graduacion}: ${e.graduacionPrevista}` : e.nota);

  function encabezado(pagina) {
    const equivalente = pagina === 'inicio' ? 'index.html' : otro.casos;
    const enlace = (href, texto, actual) =>
      `<a href="${href}"${actual === pagina ? ' aria-current="page"' : ''}>${texto}</a>`;
    const prefijo = pagina === 'inicio' ? '' : 'index.html';
    return `  <a class="skip-link" href="#contenido">${t.saltar}</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="index.html" aria-label="${t.inicio} — ${esc(cv.nombre)}">OE<span class="brand-dot">.</span></a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="nav-principal" aria-label="${t.abrirMenu}">
        <span></span><span></span><span></span>
      </button>
      <nav id="nav-principal" class="nav" aria-label="${t.navPrincipal}">
        ${enlace('index.html', t.sobreMi, 'inicio')}
        ${enlace(cfg.casos, t.casos, 'casos')}
        <a href="${prefijo}#experiencia">${t.experiencia}</a>
        <a href="${prefijo}#contacto">${t.contacto}</a>
        <a class="nav-lang" href="${rutaRelativa(cfg, otro, equivalente)}" hreflang="${otroLang}" lang="${otroLang}">${t.otroIdioma}</a>
      </nav>
    </div>
  </header>`;
  }

  function pie() {
    return `  <footer class="site-footer">
    <div class="container footer-inner">
      <p>© <span id="anio">${new Date().getFullYear()}</span> ${esc(cv.nombre)}</p>
      <p><a href="index.html">${t.sobreMi}</a> · <a href="${cfg.casos}">${t.casos}</a> · <a href="cv.pdf">${t.cvPdf}</a></p>
    </div>
  </footer>
  <script src="${assets}script.js"></script>`;
  }

  function documento({ titulo, descripcion, archivo, archivoOtro, cuerpo }) {
    return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${esc(descripcion)}">
  <title>${esc(titulo)}</title>
  <link rel="canonical" href="${urlAbsoluta(cfg, archivo)}">
  <link rel="alternate" hreflang="${lang}" href="${urlAbsoluta(cfg, archivo)}">
  <link rel="alternate" hreflang="${otroLang}" href="${urlAbsoluta(otro, archivoOtro)}">
  <link rel="alternate" hreflang="x-default" href="${urlAbsoluta(IDIOMAS.es, lang === 'es' ? archivo : archivoOtro)}">
  <link rel="stylesheet" href="${assets}styles.css">
</head>
<body>
<!-- Generado por scripts/build.mjs desde cv/${cfg.datos}. No editar a mano. -->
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
            <a class="btn btn-primary" href="${cfg.casos}">${t.verCasos}</a>
            <a class="btn btn-outline" href="cv.pdf" download="${cfg.pdfDescarga}">${t.descargarCv}</a>
          </div>
          <ul class="social" aria-label="${t.enlacesExternos}">
            <li><a href="${esc(cv.github)}" ${externo}>GitHub</a></li>
            <li><a href="${esc(cv.linkedin)}" ${externo}>LinkedIn</a></li>
            <li><a href="mailto:${esc(cv.email)}">Email</a></li>
          </ul>
        </div>
        <aside class="hero-card" aria-label="${t.datosDestacados}">
          <dl>
${destacados}
          </dl>
        </aside>
      </div>
    </section>

    <section id="experiencia" class="section">
      <div class="container">
        <header class="section-head">
          <p class="eyebrow">${t.trayectoria}</p>
          <h2>${t.experiencia}</h2>
        </header>
        <div class="timeline">
${experiencia}
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <header class="section-head">
          <p class="eyebrow">${t.proyectoFinal}</p>
          <h2>${t.tesis}</h2>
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
          <p class="eyebrow">${t.formacion}</p>
          <h2>${t.educacion}</h2>
        </header>
        <div class="edu-grid">
${educacion}
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <header class="section-head">
          <p class="eyebrow">${t.herramientas}</p>
          <h2>${t.habilidades}</h2>
        </header>
        <div class="skills-grid">
${habilidades}
        </div>
      </div>
    </section>

    <section id="contacto" class="section">
      <div class="container contact-inner">
        <header class="section-head">
          <p class="eyebrow">${t.hablemos}</p>
          <h2>${t.contacto}</h2>
        </header>
        <p class="contact-lead">${esc(t.contactoLead)}</p>
        <ul class="contact-list">
          <li><span>Email</span><a href="mailto:${esc(cv.email)}">${esc(cv.email)}</a></li>
          <li><span>LinkedIn</span><a href="${esc(cv.linkedin)}" ${externo}>${esc(corta(cv.linkedin))}</a></li>
          <li><span>GitHub</span><a href="${esc(cv.github)}" ${externo}>${esc(corta(cv.github))}</a></li>
          <li><span>${t.ubicacion}</span><span>${esc(cv.ubicacion)}</span></li>
        </ul>
        <p class="idiomas"><strong>${t.idiomas}:</strong> ${idiomas}</p>
      </div>
    </section>
  </main>

${pie()}`;

    return documento({
      titulo: `${cv.nombre} — ${cv.titular}`,
      descripcion: cv.descripcionMeta,
      archivo: 'index.html',
      archivoOtro: 'index.html',
      cuerpo,
    });
  }

  function paginaCasos() {
    const claves = ['todos', 'infra', 'operaciones', 'ia', 'backend', 'reporting', 'educativo'];
    const filtros = claves
      .filter((clave) => clave === 'todos' || cv.casos.some((c) => c.categoria === clave))
      .map(
        (clave, i) =>
          `          <button class="filter${i === 0 ? ' is-active' : ''}" type="button" data-filter="${clave}" aria-pressed="${i === 0}">${t.filtros[clave]}</button>`
      )
      .join('\n');

    const casos = cv.casos
      .map(
        (c) => `          <article class="project" data-categoria="${esc(c.categoria)}">
            <div class="project-top"><span class="project-kind">${esc(c.tipo)}</span><span class="project-scope">${esc(c.alcance)}</span></div>
            <h2>${esc(c.titulo)}</h2>
            <div class="case-detail"><h3>${t.contexto}</h3><p>${esc(c.contexto)}</p></div>
            <div class="case-detail"><h3>${t.aporte}</h3><p>${esc(c.aporte)}</p></div>
            <div class="case-detail"><h3>${t.resultado}</h3><p>${esc(c.resultado)}</p></div>
            <ul class="tags">${c.tags.map((tag) => `<li>${esc(tag)}</li>`).join('')}</ul>
          </article>`
      )
      .join('\n\n');

    const cuerpo = `${encabezado('casos')}

  <main id="contenido">
    <section class="hero hero-compact">
      <div class="container">
        <p class="eyebrow">${t.seleccion}</p>
        <h1>${t.tituloCasos}</h1>
        <p class="hero-lead">${esc(t.introCasos)}</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="filters" role="group" aria-label="${t.filtrarCasos}">
${filtros}
        </div>

        <div class="projects" id="proyectos">
${casos}
        </div>
        <p class="projects-note" id="projects-note" hidden>${t.sinCasos}</p>
      </div>
    </section>
  </main>

${pie()}`;

    return documento({
      titulo: `${t.tituloCasos} — ${cv.nombre}`,
      descripcion: t.descCasos(cv.nombre),
      archivo: cfg.casos,
      archivoOtro: otro.casos,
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
<html lang="${lang}">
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
<!-- Generado por scripts/build.mjs desde cv/${cfg.datos}. No editar a mano. -->
<header>
  <h1>${esc(cv.nombre)}</h1>
  <p class="titular">${esc(cv.titular)} · ${esc(cv.subtitular)}</p>
  <p class="contacto">${contacto}</p>
</header>

<h2>${t.perfil}</h2>
<p>${esc(cv.perfil)}</p>

<h2>${t.experiencia}</h2>
${experiencia}

<h2>${t.proyectoFinalCarrera}</h2>
<div class="item">
  <div class="fila"><h3>${esc(cv.tesis.titulo)}</h3><span>${esc(cv.tesis.anio)}</span></div>
  <p class="sub">${esc(cv.tesis.institucion)} · ${esc(cv.tesis.metodologia)}</p>
  <ul>${cv.tesis.puntos.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
</div>

<h2>${t.educacion}</h2>
${educacion}

<h2>${t.habilidades}</h2>
<div class="skills">
${cv.habilidades.map((h) => `<p><strong>${esc(h.grupo)}:</strong> ${h.items.map(esc).join(', ')}.</p>`).join('\n')}
</div>

<h2>${t.idiomas}</h2>
<p>${cv.idiomas.map((i) => `<strong>${esc(i.idioma)}:</strong> ${esc(i.nivel)}`).join(' · ')}.</p>
</body>
</html>
`;
  }

  function markdown() {
    const l = [];
    l.push(`# ${cv.nombre}`, '', `**${cv.titular}** · ${cv.subtitular}`, '');
    l.push(`${cv.ubicacion} · ${cv.email}`, '', `- LinkedIn: ${cv.linkedin}`, `- GitHub: ${cv.github}`, '');
    l.push(`## ${t.perfil}`, '', cv.perfil, '');
    l.push(`## ${t.experiencia}`, '');
    for (const x of cv.experiencia) {
      l.push(`### ${x.puesto} — ${x.empresa}`, '', `*${x.ubicacion} · ${x.desde} — ${x.hasta}*`, '');
      for (const logro of x.logros) l.push(`- ${logro}`);
      l.push('');
    }
    l.push(`## ${t.proyectoFinalCarrera}`, '', `### ${cv.tesis.titulo}`, '');
    l.push(`*${cv.tesis.institucion} · ${cv.tesis.anio} · ${cv.tesis.metodologia}*`, '');
    for (const p of cv.tesis.puntos) l.push(`- ${p}`);
    l.push('', `## ${t.educacion}`, '');
    for (const e of cv.educacion) {
      l.push(`### ${e.titulo}`, '', `${e.institucion} · ${e.periodo} · ${notaEducacion(e)}`, '');
    }
    l.push(`## ${t.habilidades}`, '');
    for (const h of cv.habilidades) l.push(`- **${h.grupo}:** ${h.items.join(', ')}.`);
    l.push('', `## ${t.idiomas}`, '');
    for (const i of cv.idiomas) l.push(`- **${i.idioma}:** ${i.nivel}.`);
    l.push('');
    return l.join('\n');
  }

  if (variante) {
    // Variante: solo un PDF privado, nunca se publica en el sitio.
    if (sinPdf) return;
    mkdirSync(privado, { recursive: true });
    const telefono = datosPrivados?.telefono ? { texto: datosPrivados.telefono, href: datosPrivados.telefonoHref } : null;
    const base = variante.archivo.replace(/\.pdf$/, '');
    const htmlVariante = join(privado, `${base}.html`);
    writeFileSync(htmlVariante, paginaImprimible(telefono));
    const pdfVariante = join(privado, variante.archivo);
    imprimirPdf(htmlVariante, pdfVariante);
    console.log(`[${lang}] private/${variante.archivo} (variante, no se publica): ${paginasPdf(pdfVariante)} página(s)`);
    return;
  }

  writeFileSync(join(salida, 'index.html'), paginaInicio());
  writeFileSync(join(salida, cfg.casos), paginaCasos());
  writeFileSync(join(salida, 'cv.html'), paginaImprimible(null));
  writeFileSync(join(salida, 'CV.md'), markdown());
  const etiqueta = cfg.dir ? `public/${cfg.dir}/` : 'public/';
  console.log(`[${lang}] HTML y Markdown generados en ${etiqueta}`);

  if (sinPdf) return;
  const pdfPublico = join(salida, 'cv.pdf');
  imprimirPdf(join(salida, 'cv.html'), pdfPublico);
  console.log(`[${lang}] ${etiqueta}cv.pdf: ${paginasPdf(pdfPublico)} página(s)`);

  if (datosPrivados?.telefono) {
    mkdirSync(privado, { recursive: true });
    const htmlPrivado = join(privado, `cv-${lang}.html`);
    writeFileSync(htmlPrivado, paginaImprimible({ texto: datosPrivados.telefono, href: datosPrivados.telefonoHref }));
    const pdfPrivado = join(privado, cfg.pdfPrivado);
    imprimirPdf(htmlPrivado, pdfPrivado);
    console.log(`[${lang}] private/${cfg.pdfPrivado} (con teléfono, no se publica): ${paginasPdf(pdfPrivado)} página(s)`);
  }
}

let navegador;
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

function imprimirPdf(html, pdf) {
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

if (!sinPdf) {
  navegador = buscarNavegador();
  if (!navegador) {
    console.error('No se encontró Chrome ni Edge. Definí CHROME_PATH o usá --sin-pdf.');
    process.exit(1);
  }
}
for (const lang of Object.keys(IDIOMAS)) generarIdioma(lang);

// Variantes del CV para postulaciones puntuales: cv/variantes/*.json pisan claves del CV base.
const dirVariantes = join(raiz, 'cv', 'variantes');
if (existsSync(dirVariantes)) {
  for (const nombre of readdirSync(dirVariantes).filter((f) => f.endsWith('.json'))) {
    const variante = JSON.parse(readFileSync(join(dirVariantes, nombre), 'utf8'));
    generarIdioma(variante.idioma, variante);
  }
}
