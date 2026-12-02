# Octavio Matias Escudero Marusich — CV y portafolio

Sitio estático personal con el CV y los casos de trabajo. Sin frameworks ni dependencias: todo el contenido sale de `cv/cv.json` (español) y `cv/cv.en.json` (inglés), y lo genera `scripts/build.mjs`. El sitio en español vive en la raíz y el inglés en `/en/`, con selector de idioma en el menú.

## Estructura

| Archivo | Contenido |
| --- | --- |
| `cv/cv.json`, `cv/cv.en.json` | **Fuente única** del CV y de los casos, por idioma. Es lo único que se edita a mano |
| `cv/private.json` | Datos que no se publican (teléfono). Ignorado por git; plantilla en `cv/private.example.json` |
| `scripts/build.mjs` | Generador sin dependencias: Node 18+ y Chrome o Edge para el PDF |
| `public/index.html`, `public/proyectos.html` | Sitio generado: CV y casos con filtros |
| `public/cv.html`, `public/cv.pdf` | CV de una página, una columna, texto real: el formato que leen los ATS |
| `public/CV.md` | El mismo CV en Markdown, para copiar en formularios |
| `cv/variantes/*.json` | Variantes para postulaciones puntuales: pisan claves del CV base y generan solo un PDF en `private/` (no se publican) |
| `public/en/` | Versión en inglés: `index.html`, `projects.html`, `cv.html`, `cv.pdf`, `CV.md` |
| `private/cv-completo.pdf`, `private/cv-complete-en.pdf` | CV con teléfono, para enviar directo. Ignorado por git, nunca se publica |
| `public/404.html`, `public/styles.css`, `public/script.js` | Página de error, estilos y menú/filtros (se editan a mano) |
| `Curriculum Octavio Escudero v1.pdf` | CV original con datos sensibles. Ignorado por git |

## Generar

```bash
npm run build          # HTML, Markdown y PDFs
npm run build:sin-pdf  # solo HTML y Markdown
```

Los archivos generados se commitean: Cloudflare Pages publica `public/` tal cual, sin paso de build. Si el navegador no está en una ruta estándar, definir `CHROME_PATH`.

## Ver en local

Abrir `public/index.html` directamente en el navegador, o servir la carpeta:

```bash
cd public
py -m http.server 8000
```

Después entrar a `http://localhost:8000`.

## Publicar en Cloudflare Pages

1. Conectar este repositorio de GitHub en **Workers & Pages → Create → Pages → Connect to Git**.
2. Seleccionar `octavioescudero/octavioescudero` y la rama `main`.
3. Framework preset: **None**. Build command: vacío. Output directory: **public**.
4. Deploy. Los cambios en `main` publican automáticamente.

El dominio `*.pages.dev` se asigna solo; un dominio propio se configura desde **Custom domains** del proyecto en Cloudflare.

## Actualizar el contenido

1. Editar `cv/cv.json` y su par `cv/cv.en.json` (mismas claves, mismo orden): perfil, experiencia, educación, habilidades y casos (`casos[].categoria` define el filtro: `infra`, `operaciones`, `ia`, `backend`, `reporting`, `educativo`).
2. Correr `npm run build` y revisar que `public/cv.pdf` y `public/en/cv.pdf` sigan en una página.
3. Commitear `cv/` y `public/` juntos.

No editar a mano los HTML, el Markdown ni el PDF generados: se sobrescriben en el próximo build.

## Fuentes de contenido y privacidad

El contenido se armó a partir del CV original, del historial público de GitHub (`Octavioescudero`) y de la actividad de GitLab corporativo (`oescudero`). Los proyectos corporativos son privados: el sitio describe áreas, tecnologías y alcance sin nombrar productos, proyectos internos ni exponer URLs. El CRM se describe como “sistema corporativo de gestión”. SQL figura como habilidad de desarrollo (confirmado el 2026-12-02); no se atribuye optimización ni administración de bases de datos. El teléfono queda fuera del sitio y del PDF público para evitar scraping; solo aparece en `private/cv-completo.pdf`. Se omitieron deliberadamente el CUIL, la fecha de nacimiento, el estado civil y el carnet de conducir porque no aportan al perfil profesional y son datos sensibles.

Perfil de LinkedIn: <https://www.linkedin.com/in/octavioescudero>. El perfil público no permite lectura automatizada; si se quiere reflejar contenido adicional de LinkedIn, incorporarlo manualmente en `index.html`.
