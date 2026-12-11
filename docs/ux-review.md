# Revisión UX/UI — Alex & Sam

Revisión independiente hecha el 10 dic 2026 sobre la PWA en `app/` (dev server, viewport 375×812 = iPhone mini/SE ampliado; los iPhone actuales tienen 390–430 pt, así que todo lo que aquí "apenas cabe" queda igual de justo en un 13 mini). Se recorrieron Inicio, Películas (las dos pestañas, ficha y alta), Lugares (las dos pestañas y ficha), Fechas (lista y ficha), Ruleta (película, ruleta propia, giro, descarte, editor), Estadísticas y Frases (lista y alta), y se leyó `src/index.css` (1.929 líneas) y todos los componentes.

> Objetivo del cliente: *"Me gusta cómo se ve y las funciones, pero siento la interfaz y la UX muy cargadas. Hazla más ligera, sin dejarla vacía."*

---

## 1. Diagnóstico

### 1.1 Resumen en una frase

La app no está cargada por **cantidad de funciones**. Está cargada por **cantidad de contenedores, de pesos tipográficos máximos y de colores de fondo que compiten entre sí**. Casi todo es una tarjeta con fondo y borde, casi todo título usa Archivo 800 en `wdth 125`, y el rojo y la arena se usan como decoración en lugar de significar algo. El resultado es que cada pantalla tiene 3–5 "protagonistas" a la vez.

### 1.2 Qué la hace sentir pesada (concreto)

**A. Todo es una caja (fondo + borde a la vez)**
- `index.css` tiene **18 declaraciones de borde de 1 px** (`border: 1px solid var(--line)`, `inset 0 0 0 1px`…) y casi siempre van **sobre un fondo relleno**: doble contención. Lo tienen `.home-card`, `.home-quote`, `.quote`, `.stat`, `.date-row`, `.place`, `.result`, `.input`, `.banner`, `.sheet` y `.empty` (este último con borde punteado).
- **Inicio** muestra 7 superficies en el primer scroll: countdown rojo, píldora "636 días juntos", tarjeta de frase y 5 `home-card`. Usan **5 rellenos distintos**: rojo con dos gradientes radiales, `brick` con un círculo rojo, `sand` sólido, `brick-soft` y `rgba(0,0,0,.22)`.
- **Fechas**: cada fila (`.date-row`) es una tarjeta con borde **y además** lleva dentro otra caja (`.date-block`, fondo `brick`): son dos cajas por fila. Con 5 fechas salen 10 rectángulos y, encima, la banda arena de "Llevamos 636 días juntos" y el countdown rojo.
- **Lugares**: cada fila es una tarjeta con borde y un círculo de color dentro (rojo, `brick` o arena según el tipo). Con 2 elementos ya se ven 3 tratamientos de color.

**B. Demasiados focos de atención**
- En el primer viewport de **Inicio** compiten el **h1 de 44 px**, el **número o corazón de 88 px** del countdown (con *heartbeat* infinito), el **"3" de 64 px** de Películas, la frase de 22 px en negrita, la tarjeta arena de Lugares (el bloque más claro de la pantalla) y el círculo rojo de la tarjeta de Películas. Son seis cosas pidiendo atención.
- `wdth 125` + `font-weight 800` aparece en **10 selectores** (h1, sheet h2, wheel h2, section-title, home-num, home-card-foot strong, countdown, together, date-block, stat num…). Cuando todo es "display", nada lo es.
- **17 tamaños de fuente distintos** en el CSS (11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24, 30, 34, 64 y 88) y **5 valores del eje de ancho** (100, 110, 112, 118 y 125). No hay una escala tipográfica: hay valores sueltos.

**C. El color decora en vez de significar**
- El **rojo** (#b81d23) se usa para: botón primario, botón `+`, pestaña activa, fondo del countdown, `.date-when.soon`, icono de restaurante, estrellas, comillas, nota en `.score b`, iconos de tipo de fecha, `.field-hint`, desacuerdos en Stats, barras y sombra de la ruleta. Así nunca queda claro "qué es lo importante aquí".
- La **arena sólida** aparece sin un criterio fijo: tarjeta de Lugares en Inicio, banda "días juntos", la frase 5n+3 en Frases, los iconos de café y viaje, la portada `art-3` y un gajo de la ruleta.
- El CSS tiene **unos 35 valores de color** (12 opacidades distintas del rojo y 9 de la arena), más hex sueltos (`#6e1216`, `#b9a585`, `#ff8a8f`, `#2a1414` duplicado de `--brick-soft`).

**D. Redundancia de información**
- **Tarjeta de película vista**: el título sale **dos veces** (en la portada generada y en `.card-title`) y la nota **tres veces** (badge `★ 3`, chip `J 3` y chip `L 3`). Además lleva la marca "L&J" en cada portada y la fecha completa con año, que se parte en dos líneas ("26 sept / 2026").
- **Ficha de película**: el título aparece tres veces (encabezado del sheet, portada y campo "Título"), y el estado dos (píldora "Ya vista" y chips de Estado).
- **Ruleta**: el nombre de la ruleta aparece en el chip seleccionado y otra vez como h2 justo debajo.
- **"Días juntos"**: está en la píldora del countdown de Inicio y en la banda arena de Fechas.
- **Estadísticas** se abre desde 2 sitios (botón en Películas y tarjeta en Inicio), pero desde la barra inferior no se llega. **Frases** solo se abre desde Inicio.
- **Eyebrows** en cada cabecera ("Alex & Sam", "Para ir juntos", "Lo que celebramos", "Para decidir", "En números", "Para no olvidar"): son seis líneas de texto en mayúsculas espaciadas que no aportan información.

**E. Las fichas son formularios, no fichas**
- Tocar una película abre **directamente un formulario de edición**. La ficha de una película vista tiene **9 grupos de campos y 14 chips**: título, estado (3), fecha, lugar, 2 filas de estrellas de 40 px, "¿Quién la había visto antes?" (4), "Recomendada por" (2), notas, botón Guardar y "Borrar película". Para *consultar* una película hay que recorrer un formulario entero.
- Cada etiqueta de campo va en **MAYÚSCULAS, 12 px, tracking 0.06 em** (`.field > span`). Con 8–10 campos por sheet, eso crea un ritmo "de formulario de banco".
- **Inconsistencias**: el estado es un chip-group en Películas y un `segmented` en Lugares. "Guardar" se llama "Guardar", "Guardar cambios" o "Agregar" según la ficha. "Recomendada por" en Películas equivale a "Lo propuso" en Lugares.
- El alta de película muestra de entrada "¿Quién la había visto antes?" con "Nunca vista" preseleccionado. Es un dato que casi nunca importa al crearla.

**F. Movimiento en todo**
- **13 `@keyframes` y 26 usos de `animation`**: fundido de página en cada cambio de ruta, *stagger* en cada lista (`.card`, `.quote`, `.date-row`, `.place`, `.home-card`, `.stat`), `wheel-in` con rotación de −20°, `reveal` con blur, `star-pop`, `bar-in`, `shake`, `pulse` y un **heartbeat infinito**. Cada vez que se cambia de pestaña, toda la pantalla "llega" otra vez. En uso diario (abrir la app 5 veces al día) esto cansa y hace sentir la app lenta.

**G. Cabeceras pesadas**
- El patrón eyebrow + h1 44 px + botón rojo redondo de 44 px ocupa unos 90 px en cada pantalla. Sumado al `segmented` (44 px), el buscador (46 px) y los chips de filtro (34 px), **Películas usa unos 230 px antes del primer póster** y **Lugares unos 200 px antes del primer lugar**.

**H. Errores visibles**
- **Ruleta: scroll horizontal.** `document.scrollWidth = 392` en un viewport de 375. La causa es que `.wheel-svg` se rota con `transform: rotate()` sobre el propio `<svg>`: su caja rotada sobresale. En iPhone la página "se mueve de lado" y la barra inferior se desplaza (se vio en la captura).
- **Inicio: "Estadísticas" no cabe** en la `home-card` a 375 px (19 px, `wdth 125`) y el subtítulo se corta ("12 vistas juntos · not…").
- **Ruleta: etiquetas cortadas** a 8–11 caracteres ("The Notebo…", "Hamburgues…", "Comida cas…").
- **"4 para decidir"** en Inicio (`wheels.length + 2`) no se entiende.
- **Contraste**: el texto rojo de 11 px de la pestaña activa sobre negro da unos 3,2:1 (no cumple AA). El texto arena sobre el botón rojo da unos 3,6:1 en 16 px (no cumple AA para texto normal). Los placeholders (`rgba(...,.35)`) dan unos 2,2:1. Las etiquetas `.count` (12 px con `opacity .7` sobre `sand-dim`) quedan por debajo de 3:1.
- `.home-card .avatar`: en modo local el botón de cuenta no aparece. Está bien para desarrollo, pero en producción el único acceso a la cuenta es una inicial en Inicio, sin pista visual.

### 1.3 Lo que funciona y hay que conservar

- **Identidad de color**: rojo, ladrillo, arena y negro tienen carácter, son cálidos y se reconocen. No hay que cambiar la paleta, solo **dosificarla**.
- **Archivo con eje de ancho**: el h1 ancho y pesado es la firma visual. Hay que mantenerlo **solo** para el h1 y el número del countdown.
- **Portadas generadas** (`.poster-fallback`, `art-0…4`): tienen encanto y hacen que la lista nunca se vea rota. Hay que bajarles el volumen, no quitarlas.
- **Countdown** a la próxima fecha y el contador de días juntos: es la mejor idea emocional de la app.
- **Bottom sheet** con arrastre, *exit* animado, `Escape` y bloqueo de scroll: está muy bien implementado (`Sheet.tsx`).
- **Ruleta conectada** a películas por ver y lugares por ir, con "Ver película" al terminar: es una funcionalidad muy de pareja.
- **Estrellas con medios puntos**, `aria-valuetext` y teclado.
- **Local-first y offline** con la cola de cambios y su banner.
- **Microcopy en "ustedes"**, cercano y en buen español ("Anoten ese restaurante…", "Nunca vista").
- Se respeta `prefers-reduced-motion`. El feedback `scale(.97)` al tocar está bien medido.

---

## 2. Principios de diseño (dirección "ligera pero cálida")

1. **Un protagonista por pantalla.** Cada pantalla tiene un solo elemento con peso máximo: el countdown en Inicio, la rueda en Ruleta, las portadas en Películas. Todo lo demás baja a texto regular.
2. **Superficie por excepción.** El fondo negro es la superficie por defecto. Las listas se separan con espacio y líneas finas, no con cajas. Una tarjeta rellena solo aparece cuando agrupa algo que se toca como unidad *y* es protagonista. Nunca borde + fondo a la vez.
3. **El color significa algo.** Rojo = acción o "ahora" (botón primario, el próximo evento, lo seleccionado). Arena = texto. Ladrillo = la *única* superficie elevada (sheets, inputs). Nada de bloques arena decorativos.
4. **Ver antes que editar.** Tocar algo muestra una ficha de lectura limpia con 1–2 acciones rápidas. La edición completa queda detrás de "Editar".
5. **Lo de hoy primero.** La app debería responder "¿qué nos toca?" (próxima fecha, qué ver esta noche, a dónde ir el sábado) y no ser un índice de secciones.
6. **Calidez en los detalles, no en la decoración.** Lo personal sale de nombres, iniciales, fotos, fechas y frases. No hacen falta círculos de gradiente ni marcas "L&J" repetidas.
7. **Movimiento solo como respuesta.** Animar lo que el usuario provoca (abrir un sheet, girar, calificar, marcar). No animar la llegada a una pantalla ni los elementos que ya estaban.
8. **Escala corta, ritmo regular.** Seis tamaños de texto, una escala de espacio de 4 pt y tres radios. Si algo necesita un valor nuevo, probablemente está pidiendo demasiada atención.

---

## 3. Requisitos de un hub para pareja

Se deducen de lo que ya existe (películas, lugares, fechas, ruleta, frases, estadísticas), de cómo lo usa una pareja que vive o sale junta y de patrones conocidos de apps para parejas (Paired, Between, Honeydue, Splitwise, Notion templates de "couple OS"). Prioridad: Alta, Media o Baja. Esfuerzo: S (≤1 día), M (2–4 días) o L (1+ semana).

### Memorias (lo que vivimos)
| Requisito | Estado | Prioridad | Esfuerzo |
|---|---|---|---|
| Registrar lo que vimos o visitamos, con nota de cada uno | Existe (películas, lugares) | Alta | — |
| Frases y momentos memorables | Existe (frases) | Media | — |
| **Fotos** asociadas a un lugar, fecha o película (1–3 por elemento) | Falta | Alta | M |
| **Línea de tiempo / diario** unificada: "qué hicimos este mes" | Falta | Alta | M |
| "Hace un año…" (recuerdos que resurgen) | Falta | Media | S |
| Resumen anual tipo "Wrapped" | Falta | Baja | M |

### Planificación (lo que viene)
| Requisito | Estado | Prioridad | Esfuerzo |
|---|---|---|---|
| Fechas especiales con cuenta regresiva | Existe | Alta | — |
| **Planes con fecha** que nacen de un lugar o película ("vamos a La Trattoria el sábado") | Parcial (fecha "plan" aislada) | Alta | M |
| **Recordatorios / notificaciones push** (cumpleaños, aniversario, plan mañana) | Falta | Alta | M (iOS 16.4+ PWA push) |
| Añadir al calendario del iPhone (.ics) | Falta | Media | S |
| Lista de **ideas de cita** / bucket list (cosas por hacer, no solo lugares) | Falta | Media | S |
| Viajes: itinerario, reservas, documentos | Falta | Baja | L |

### Decisiones
| Requisito | Estado | Prioridad | Esfuerzo |
|---|---|---|---|
| Ruleta para decidir | Existe | Media | — |
| **"¿Qué vemos hoy?"** con filtros (duración, género, quién la propuso) | Parcial | Media | M |
| Votación o "match" de los dos (cada uno marca 👍 y salen las coincidencias) | Falta | Media | M |

### Listas compartidas
| Requisito | Estado | Prioridad | Esfuerzo |
|---|---|---|---|
| **Lista de compras / mandados** compartida con check | Falta | Alta | S–M |
| Regalos: ideas de regalo por persona (privadas para el otro) | Falta | Alta | M (privacidad) |
| Series, libros y juegos además de películas | Falta | Media | M |
| Recetas para cocinar juntos | Falta | Baja | M |

### Finanzas compartidas
| Requisito | Estado | Prioridad | Esfuerzo |
|---|---|---|---|
| Gastos compartidos simples (quién pagó, saldo) | Falta | Media | M |
| Ahorro para un objetivo (viaje) con barra de progreso | Falta | Baja | S |

### Rituales y relación
| Requisito | Estado | Prioridad | Esfuerzo |
|---|---|---|---|
| Contador de días juntos | Existe | Alta | — |
| **Nota rápida / "pensé en ti"** visible para el otro en Inicio | Falta | Media | S |
| Pregunta del día o check-in semanal | Falta | Baja | M |
| Ver qué agregó el otro desde la última visita ("Alex agregó 2 películas") | Falta | Alta | S |

### Base técnica / producto
| Requisito | Estado | Prioridad | Esfuerzo |
|---|---|---|---|
| Sincronización entre los dos teléfonos y offline | Existe | Alta | — |
| **Autoría**: quién creó o editó cada cosa | Falta en UI | Alta | S |
| Búsqueda global | Falta | Media | M |
| Deshacer borrado (en lugar de `confirm()`) | Falta | Alta | S |
| Exportar o respaldar datos | Falta | Media | S |
| Atajos de iOS / acción rápida desde el ícono | Falta | Baja | S |

---

## 4. Lista de cambios UI/UX

Formato: **#. [Pantalla / componente] — Problema → Cambio.** (P1 = imprescindible, P2 = debería, P3 = deseable)

### 4.1 Sistema global (tokens)

1. **[Global · tipografía]** Hay 17 tamaños y 5 anchos → definir la escala `--fs-12, 14, 16, 20, 28, 40` más un `--fs-hero` de 64 solo para el countdown. Anchos permitidos: `wdth 100` (texto) y `wdth 125` (solo `h1.display` y el número del countdown). Sustituir 15→16, 13→14, 17/18/19/21/22/24→20, 30/34→28, 88→64. **P1**
2. **[Global · h1]** `h1.display` usa `clamp(34px, 9vw, 44px)` y pesa demasiado en pantallas de sección → **28 px** (`wdth 125`, peso 800) en secciones; **40 px** solo en el saludo de Inicio. **P1**
3. **[Global · títulos secundarios]** `.section-title`, `.sheet-head h2`, `.wheel-head h2` y `.home-card-foot strong` usan la variante display ancha → `wdth 100`, peso 700, 20 px (sheet) y 17 px (sección). Quitar la clase `display` de esos h2. **P1**
4. **[Global · color]** Unos 35 valores de color sueltos → consolidar en tokens: `--bg #000`, `--surface-1 #140b0b` (sheet), `--surface-2 #1e1010` (inputs, segmented), `--text` (arena), `--text-2` (arena .64), `--text-3` (arena .40), `--hairline` (arena .10), `--accent #b81d23`, `--accent-ink #e5484d` (rojo para *texto* sobre negro, ≈5:1), `--accent-pressed`. Eliminar `#6e1216`, `#b9a585` y `#ff8a8f`, y unificar `#2a1414` con su token. **P1**
5. **[Global · bordes]** Borde + fondo en 11 componentes → regla: **o fondo o línea, nunca las dos**. Quitar `border` de `.home-card`, `.home-quote`, `.quote`, `.stat`, `.result`, `.banner` y `.sheet`; los inputs conservan solo fondo (el borde aparece en `:focus`). **P1**
6. **[Global · radios]** Los radios son 14, 10, 24, 6, 18 y 999 → tres tokens: `--r-sm 10`, `--r-md 16` y `--r-pill 999`, más el sheet a 20. **P2**
7. **[Global · espacio]** Márgenes de 6/8/10/12/14/16/18/22/26… → escala de 4 pt: 4, 8, 12, 16, 24, 32, 48. Separación entre bloques de página = 32; dentro de un bloque = 12. Más aire entre bloques y menos dentro de ellos se lee como "más ligero" sin quitar nada. **P1**
8. **[Global · sombras]** Las sombras decorativas (`.poster` 0 14px 30px, `.wheel::after` glow rojo de 90px y `.sheet` –20px 60px) → quitar el glow de la rueda y la del póster; dejar solo la del sheet. **P2**
9. **[Global · eyebrows]** Las 6 eyebrows de cabecera no aportan información → eliminarlas en todas las secciones. En Inicio, convertir la fecha en texto normal de 14 px `--text-2` (sin mayúsculas). **P1**
10. **[Global · mayúsculas]** Las mayúsculas espaciadas aparecen en `.eyebrow`, `.field > span` y `.date-block span` → solo en `.date-block span` (mes). Las etiquetas de campo pasan a sentence case, 14 px, peso 500, `--text-2`. **P1**
11. **[Global · botón primario]** El texto arena sobre rojo da 3,6:1 → oscurecer el fondo del botón a `#a3191f` (≈4,5:1) o subir el texto a 17 px/600. Que el botón ocupe todo el ancho solo al final de un sheet. **P1**
12. **[Global · botón +]** El botón rojo de 44 px en cada cabecera es un foco permanente → `icon-btn ghost` (sin relleno rojo, icono arena) de 40 px en la cabecera. El rojo queda para la acción primaria *dentro* del contexto (Guardar, Girar). **P1**

### 4.2 Navegación e IA

13. **[Nav inferior]** El texto rojo de 11 px de la pestaña activa no cumple contraste, y la píldora de fondo duplica la señal → pestaña activa con icono y texto en arena al 100 % y las inactivas a `--text-3`; quitar `.nav-ico` background. Si se quiere un acento, un punto de 4 px rojo bajo el icono. **P1**
14. **[Nav · IA]** Frases y Estadísticas son páginas huérfanas (solo se llega desde Inicio y sin pestaña activa) → **reorganizar en 4 pestañas**: *Hoy* (Inicio), *Películas*, *Lugares*, *Nosotros* (Fechas + Frases + Estadísticas + Cuenta). La Ruleta pasa a ser una **acción** ("Decidir") dentro de Películas y Lugares y un atajo en Hoy, no un destino. **P2**
15. **[Nav]** La altura `--nav-h: 68px` más el safe area deja una barra muy alta → 56 px y etiquetas de 10–11 px peso 500. **P3**
16. **[Stats]** Solo cubre películas, pero se llama "Estadísticas" → renombrar a "Nuestras películas en números" dentro de Películas, o ampliarla (ver feature 20). Quitar el acceso duplicado de Inicio. **P2**
17. **[Global · volver]** Las páginas secundarias usan un botón circular "volver" a la derecha (Frases, Stats), que no es el patrón de iOS → flecha "‹" a la **izquierda** del título, sin fondo, y gesto de deslizar desde el borde (o la página como sheet). **P2**

### 4.3 Inicio

18. **[Inicio · estructura]** 7 superficies y 5 rellenos → reestructurar en 3 zonas: **(1)** saludo con fecha; **(2)** un único bloque protagonista (el countdown); **(3)** una lista ligera "Para esta semana / Para hoy" con filas sin caja (siguiente película por ver, lugar pendiente, frase). Eliminar el grid `.home-grid` como menú de secciones: la barra inferior ya cumple esa función. **P1**
19. **[Inicio · countdown]** Tiene dos gradientes radiales, una píldora, un número de 88 px y un corazón que late sin parar → número de 64 px, quitar los dos `radial-gradient` (rojo plano o, mejor, `--surface-1` con el número en rojo) y sacar "636 días juntos" a una línea debajo del bloque. El heartbeat se reproduce **una vez** al entrar el día del evento, no en bucle. **P1**
20. **[Inicio · saludo]** Con `me` nulo el h1 dice "Alex & Sam", y con sesión "Hola, Sam" → mantener "Hola, Sam" y añadir debajo una línea contextual de 14 px: "Faltan 14 días para el cumple de Alex" o "Alex agregó 2 películas". Es calidez sin cajas. **P2**
21. **[Inicio · frase del día]** Es una tarjeta con fondo, borde, eyebrow y 22 px bold → texto en cursiva o regular de 17 px, `--text-2`, comillas en rojo, **sin caja**, al final de la página como "firma". **P1**
22. **[Inicio · home-cards]** "3 por ver" en 64 px, la tarjeta arena de Lugares y el círculo rojo de Películas → si se conserva un acceso a secciones, que sea una **lista** de filas de 52 px: icono de 20 px `--text-2`, nombre y dato a la derecha ("3 por ver"), separadas por hairline. Nada de arena sólida ni círculos. **P1**
23. **[Inicio · "Estadísticas" desborda]** El título no cabe a 375 px → se resuelve con 3/22. Si se mantiene la tarjeta, `font-size: 17px; wdth 100`. **P1**
24. **[Inicio · copy]** "4 para decidir" no se entiende → "Decidir qué ver o a dónde ir". "12 vistas juntos · nota media ★ 3.7" → "12 vistas · ★ 3,7" (coma decimal en español). **P2**
25. **[Inicio · cuenta]** La cuenta es una inicial en un círculo ghost sin pista → mantener el avatar, pero mostrar **las dos iniciales superpuestas** (J+L), con la propia delante, para que se lea como "nosotros"; y moverla a *Nosotros* si se aplica 14. **P3**

### 4.4 Películas

26. **[Películas · cabecera]** Tiene eyebrow, h1, botón de Stats y botón + rojo → h1 de 28 px y, a la derecha, un solo `+` ghost. Stats se mueve al final de la pestaña *Vistas* ("Ver nuestras estadísticas ›"). **P1**
27. **[Películas · buscador]** El campo de búsqueda de 46 px siempre visible, más el segmented → ocultar la búsqueda tras un icono de lupa, o mostrarla solo cuando haya más de 12 elementos en la pestaña. **P2**
28. **[Películas · tarjeta vista]** Título ×2 y nota ×3 → bajo el póster, **una línea**: título (15→16 px, 2 líneas máx.) y una segunda línea `--text-2` de 14 px: "★ 3,5 · 26 sept". Quitar el badge del póster en Vistas y quitar los chips `J/L` (el detalle J vs L va en la ficha). Fecha sin año si es del año en curso. **P1**
29. **[Películas · portada generada]** Las 5 variantes (rayas, círculos, bandas, arena) dentro de un grid de 2 columnas son ruidosas → reducir a 2–3 variantes tonales (ladrillo y negro con un único acento rojo pequeño), quitar `.poster-mark` "L&J" y, en el grid, **ocultar `.card-title` si la portada es generada** (el título ya está en la portada) o quitar el título de la portada. Una de las dos, no ambas. **P1**
30. **[Películas · tarjeta por ver]** "Recomienda Alex" en cada tarjeta → reemplazar por una inicial de 18 px (avatar "L" o "J") en la esquina del póster, o nada. "Viendo" se mantiene como único badge. **P2**
31. **[Películas · grid]** `gap: 14px` con títulos de 2 líneas → `column-gap 12px; row-gap 24px`. Más aire vertical entre filas que horizontal, para que cada póster "respire". **P3**

### 4.5 Ficha de película (MovieSheet)

32. **[MovieSheet · modo lectura]** Tocar abre un formulario de 9 grupos → **vista de lectura**: póster grande, título, año, sinopsis (3 líneas con "más"), "Sam ★ 4 · Alex ★ 4,5", fecha y lugar en una línea, notas. Acciones: botón primario contextual ("Ya la vimos" si está por ver, "Calificar" si falta nota) y un link "Editar". **P1**
33. **[MovieSheet · alta]** Muestra 5 grupos de campos y 9 chips → **solo título** (con búsqueda en TMDB) y botón "Agregar". "Recomendada por" se rellena automáticamente con quien la agrega (`me.user`). "¿Quién la había visto antes?", estado y notas van tras "Más detalles" (`<details>`). **P1**
34. **[MovieSheet · "Ya la vimos"]** Marcarla como vista debería ser un flujo rápido → al pulsar, mostrar un mini-paso: fecha (hoy por defecto), lugar como chips Cine/Casa/Online (no datalist) y las dos calificaciones; Guardar. Una sola pantalla y sin scroll. **P1**
35. **[MovieSheet · estrellas]** Dos filas de estrellas de 40 px con etiqueta → una sola fila por persona con el nombre a la izquierda en la misma línea ("Sam ★★★★☆ 4"), estrellas de 32 px. Ocupa la mitad de alto. **P2**
36. **[MovieSheet · "¿Quién la había visto?"]** 4 chips con texto largo ("Vista por los dos") → 2 toggles por persona ("Sam ya la había visto", "Alex ya la había visto") dentro de "Más detalles". **P2**
37. **[MovieSheet · redundancia]** El título sale en el sheet-head, en el póster y en el campo → en lectura, título solo en la cabecera; en edición, el sheet-head dice "Editar" y el título queda en el campo. Quitar `.pill` de estado. **P1**

### 4.6 Lugares y PlaceSheet

38. **[Lugares · filas]** Tarjeta con borde y círculo de color por tipo → fila **sin caja**: icono de 20 px en `--text-2` (sin círculo de color), nombre de 16 px, meta de 14 px, nota a la derecha y hairline entre filas. Altura 60 px. **P1**
39. **[Lugares · filtros]** Los chips de tipo aparecen con apenas 2 elementos por pestaña → mostrar filtros solo si la pestaña tiene **6 o más** elementos y más de un tipo. Calcular `kinds` sobre la pestaña actual, no sobre todos los lugares. **P2**
40. **[Lugares · meta]** "Centro · Lo propuso Alex" → "Centro" + inicial de quien lo propuso como avatar mini. Si no hay zona, no mostrar el tipo como sustituto. **P3**
41. **[PlaceSheet · alta]** 6 tipos en chips, zona, enlace, botón Maps, estado, propuso y notas → alta con **nombre + tipo** (chips de una línea con scroll horizontal) + "Agregar". Zona, enlace y notas van en "Más detalles". El botón "Buscar en Maps" solo en modo lectura. **P1**
42. **[PlaceSheet · lectura]** Igual que 32: nombre, tipo · zona, botón "Abrir en Maps", notas y notas J/L si ya fueron. Acción primaria: "Ya fuimos" → mini-paso de fecha + notas. **P1**
43. **[PlaceSheet · consistencia]** El estado usa segmented aquí y chips en Películas → usar el mismo control. Recomendación: no mostrarlo como campo, sino como acción ("Ya fuimos" / "Volver a por ir"). **P2**

### 4.7 Fechas

44. **[Fechas · banda "días juntos"]** El bloque arena sólido compite con el countdown rojo → convertirlo en una línea de texto bajo el countdown: "636 días juntos · desde el 14 mar 2025". **P1**
45. **[Fechas · filas]** Doble caja (`.date-row` + `.date-block`) → fila sin fondo; `.date-block` sin fondo (número 20 px y mes 11 px en mayúsculas `--text-3`), y una hairline entre filas. `.date-when.soon` pasa de píldora roja a texto `--accent-ink`. **P1**
46. **[Fechas · meta]** "Cumple 25 · Jueves" con icono rojo → quitar el icono de tipo (el título ya dice "Cumple de Alex") y dejar "Cumple 25 · jueves" en `--text-2`. **P2**
47. **[Fechas · ficha]** La ficha de edición es la vista de detalle → la lectura muestra "Faltan 72 días · sáb 20 feb 2027" con la nota y "Añadir al calendario". Editar queda detrás de un link. En el alta, "¿Se repite?" se oculta y se infiere del tipo (ya se hace) salvo para "Otra". **P2**
48. **[Fechas · secciones]** "Después" y "Ya pasaron" con h2 display de 18 px → 14 px, peso 600, `--text-2`, sentence case. "Ya pasaron" colapsado por defecto ("Ver 3 pasadas"). **P2**

### 4.8 Ruleta

49. **[Ruleta · overflow]** El `<svg>` rotado genera 17 px de scroll horizontal → rotar un `<g>` interno en lugar del `<svg>`, o poner `overflow: clip` en `.wheel`. Añadir `overflow-x: clip` a `.app` como red de seguridad. **P1**
50. **[Ruleta · título duplicado]** Chip seleccionado + h2 con el mismo texto → quitar `.wheel-head h2` en ruletas propias (dejar solo el lápiz junto a los chips) o quitar el chip activo y mostrar el título como selector desplegable: "¿Qué comemos? ▾". **P1**
51. **[Ruleta · etiquetas]** Truncado a 8–11 caracteres → permitir 2 líneas en los gajos (tamaño de fuente según `n`) y mostrar la opción completa en el `aria-live`. Con más de 8 opciones, ocultar los textos y mostrar solo el resultado. **P2**
52. **[Ruleta · colores de gajos]** 4 colores alternos, incluido arena sólido, es lo más saturado de la app → rojo y ladrillo alternos con el gajo ganador resaltado en arena **solo al terminar**. Quitar el glow `.wheel::after`. **P2**
53. **[Ruleta · resultado]** "Girar otra vez" + "Ver película" + "Descartar y seguir" + link de restaurar → resultado con **una** acción primaria contextual ("¡Esa! Ver película" / "Vamos") y dos links de texto ("Girar otra vez", "Descartar"). **P2**
54. **[Ruleta · entrada]** `wheel-in` (rotación −20° + escala) cada vez que se cambia de ruleta → quitarla; solo un *crossfade* de 150 ms. **P3**

### 4.9 Estadísticas y Frases

55. **[Stats · grid]** 4 tarjetas con borde, una roja sólida → una fila de 3 números grandes sin caja (28 px, `wdth 125`) con etiqueta de 14 px debajo: "12 vistas", "12 en 2026" y "55 % misma nota". "3 por ver" ya está en Películas. **P2**
56. **[Stats · secciones]** Hay 5 secciones con h2 display → limitar a 3 ("¿Quién es más exigente?", "Las mejores", "Donde no estamos de acuerdo") y dejar "Dónde las vemos" como una línea: "Casi siempre en el cine (7 de 12)". **P3**
57. **[Stats · desacuerdos]** "J 3.8 · L 2" en rojo bold → dos mini-barras o "Sam 3,8 · Alex 2" en `--text-2`, con la diferencia "+1,8" en acento. **P3**
58. **[Frases · tarjetas]** Se alternan 3 fondos (`brick`, `brick-soft` y arena en 5n+3) → sin caja: cada frase a 20 px peso 600, comillas rojas, meta de 14 px y hairline o 32 px de separación. Si se quiere un toque, solo la frase más reciente en `--surface-2`. **P1**
59. **[Frases · "Sin detalles"]** Rellena el vacío con ruido → si no hay meta, no mostrar nada. **P1**
60. **[Frases · alta]** Fecha y contexto siempre visibles → frase + "¿Quién la dijo?" (preseleccionar a la otra persona, que es lo más común) y lo demás en "Más detalles". Fecha por defecto: hoy. **P2**

### 4.10 Sheets y formularios (general)

61. **[Sheet · cabecera]** `h2.display` de 24 px + botón X de 44 px con fondo → título de 20 px `wdth 100` peso 700 y X sin fondo (icono de 20 px en `--text-2`, área táctil de 44). En iOS el gesto de arrastre ya cierra. **P1**
62. **[Sheet · altura]** Siempre llega hasta el 92 dvh con scroll interno → en las altas cortas (frase, fecha), el sheet se ajusta al contenido. Ya lo hace, pero con "Más detalles" quedará en menos de la mitad de pantalla. **P2**
63. **[Sheet · borrar]** `confirm()` nativo y un link subrayado → mover "Borrar" a un menú "⋯" en la cabecera del modo lectura; borrar sin `confirm` y mostrar un **toast "Borrada · Deshacer"** durante 5 s. **P1**
64. **[Sheet · botones]** "Guardar", "Guardar cambios" y "Agregar" mezclados → alta = "Agregar"; edición = "Guardar". **P2**
65. **[Formularios · inputs]** Borde y fondo; los inputs de 46 px, más etiqueta y espaciado, suman unos 80 px por campo → input de 44 px sin borde (`--surface-2`), etiqueta de 14 px a 6 px del input y 16 px entre campos. **P2**
66. **[Formularios · teclado iOS]** Los inputs de 16 px evitan el zoom (bien); mantenerlo. Añadir `enterkeyhint="done"` y que Enter en el título haga "Agregar" en las altas de un solo campo. **P2**

### 4.11 Estados vacíos

67. **[Empty · estilo]** `.empty` con borde punteado y 48 px de padding se ve como un "error" → sin borde: icono de 32 px `--text-3`, una frase de 16 px y **un botón** de acción ("Agregar la primera"). **P1**
68. **[Empty · copy]** "Aún no hay frases." es seco → "Cuando alguno diga algo memorable, guárdenlo aquí." + botón "Agregar frase". "Todavía no han visto ninguna." → "La primera que vean juntos aparecerá aquí." **P2**
69. **[Empty · Ruleta]** "Necesitan al menos 2 películas por ver para girar." → añadir el botón "Agregar película" que abra `MovieSheet`. **P2**

### 4.12 Movimiento

70. **[Motion · página]** `page-in` en cada cambio de pestaña → quitar en las pestañas de la barra (las apps nativas no animan el cambio de tab) y mantenerlo solo al entrar a una subpágina. **P1**
71. **[Motion · stagger]** `item-in` escalonado en todas las listas en cada render → animar solo **los elementos nuevos** (tras agregar), no la lista entera al montar. Quitar `animation` de `.card`, `.quote`, `.date-row`, `.place`, `.home-card`, `.stat` y `.empty`. **P1**
72. **[Motion · heartbeat]** Infinito → 1 iteración. **P1**
73. **[Motion · conservar]** Sheet in/out, `scale(.97)` al presionar, el giro de la ruleta, el `star-pop`, el slider del segmented y `bar-in` (una vez) → se quedan: responden a acciones. **P1**
74. **[Motion · reveal]** El resultado de la ruleta entra con blur de 6 px → dejar solo escala + opacidad en 200 ms (el blur es caro en iOS y no aporta). **P3**

### 4.13 Microcopy

75. **[Copy · decimales]** "3.7", "4.5" con punto → `toLocaleString('es')` con coma ("3,7"). **P2**
76. **[Copy · fechas]** "26 sept 2026" se corta en las tarjetas → sin año si es el año en curso ("26 sept"); "hace 3 d" → "hace 3 días". **P2**
77. **[Copy · consistencia]** "Recomendada por" / "Lo propuso" / "Recomienda" → unificar en "Idea de Alex" o en el avatar con la inicial. **P2**
78. **[Copy · sincronización]** El banner de cambios pendientes y el de error usan frases largas → "2 cambios sin enviar" (con icono de nube) y "No se pudo sincronizar · Reintentar". Que sea discreto, sin caja, arriba a la derecha. **P2**

### 4.14 Accesibilidad

79. **[A11y · contraste]** Rojo como texto pequeño (nav, `.score b`, `.diff`, `.result-card .eyebrow`, `.field-hint`) da unos 3,2:1 → usar `--accent-ink #e5484d` para texto rojo. Los placeholders a .45 como mínimo. Quitar `opacity: .7` de `.count`. **P1**
80. **[A11y · tap targets]** Los chips de 34 px, los botones de quitar opción de 36 px y `.icon-btn.small` de 36 px → mínimo 44 px de área táctil (se puede extender con un `::after` invisible sin cambiar el tamaño visual). **P2**
81. **[A11y · estrellas]** Las mitades de estrella son botones de unos 20 px de ancho, y al pasar el puntero se previsualiza un valor (al hacer scroll sobre la ficha se vio "2" en lugar de "3"; solo era el hover, pero confunde) → desactivar el hover en `pointer: coarse` y aumentar el gap. **P2**
82. **[A11y · semántica]** Las tarjetas de película son `<button>` con todo el contenido dentro y sin `aria-label` → `aria-label="Us, vista el 9 oct, nota 3"`. `role="tablist"` sin `aria-controls`. Los sheets no devuelven el foco al disparador al cerrarse. **P3**
83. **[A11y · Dynamic Type]** Todo está en px → usar `rem` en la escala tipográfica para respetar el tamaño de texto de iOS (con `-webkit-text-size-adjust` y `font: -apple-system-body` en la raíz). **P3**

### 4.15 PWA / iOS

84. **[PWA · status bar]** `black-translucent` + `theme-color #000` es correcto. Añadir un degradado superior de 1–2 px o desenfoque al hacer scroll para que el contenido no choque con el notch (no hay cabecera sticky). **P3**
85. **[PWA · fuentes]** Archivo se carga de Google Fonts (la primera carga offline sale sin la fuente) → autohospedar el woff2 variable con subset latino en `public/` y precargarlo. Así funciona offline desde el primer día y sin FOUT. **P2**
86. **[PWA · splash]** El splash es el corazón pulsando en loop → mostrarlo 1 vez y estático. Añadir `apple-touch-startup-image` para evitar el destello negro. **P3**
87. **[PWA · gestos]** No hay *pull-to-refresh* para forzar la sincronización (se bloquea con `overscroll-behavior-y: none`) → sincronizar en `visibilitychange` (probablemente ya lo hace) y mostrar "Actualizado hace 2 min" en *Nosotros*. **P3**
88. **[PWA · manifest]** La descripción "Nuestro diario: películas, frases y más." está desactualizada → "Nuestro espacio: planes, recuerdos y decisiones". Añadir `shortcuts` (Agregar película, Girar ruleta, Próxima fecha). **P3**

---

## 5. Lista de features

Formato: **#. Nombre** — descripción · *por qué importa* · Prioridad / Esfuerzo · Dependencias.

### Mejoras a lo existente

1. **Modo lectura en todas las fichas** — Películas, lugares y fechas abren una vista limpia con acciones rápidas; la edición va aparte. · *Es la causa número uno de la sensación de carga.* · Alta / M · ninguna.
2. **"¿Quién agregó qué?" + novedades** — Guardar `createdBy`/`updatedBy` en cada registro y mostrar en Hoy: "Alex agregó *The Notebook* y *La Trattoria*". · *Hace sentir la presencia del otro: es el corazón de un hub de pareja.* · Alta / S · columna nueva en D1 y en `worker/`.
3. **Deshacer en lugar de confirmar** — Toast con "Deshacer" tras borrar o marcar. · *Menos fricción y menos miedo.* · Alta / S · ninguna.
4. **Calificación asíncrona** — Si Sam califica y Alex no, Hoy muestra "Alex, falta tu nota de *Us*". Las notas del otro se ocultan hasta que ambos califican (modo "a ciegas"). · *Convierte las notas en un juego de pareja y aumenta la calidad de las estadísticas.* · Alta / S–M · depende de 2.
5. **Películas: TMDB enriquecido** — Duración, género y dónde verla (watch providers de TMDB para su país). · *Responde "¿la podemos ver hoy y dónde?"* · Media / M · clave TMDB (ya existe el proxy).
6. **Películas: series** — Tipo "serie" con temporada y episodio actual ("Viendo T2E5"). · *Las parejas ven más series que películas.* · Media / M · tipo nuevo.
7. **Ruleta inteligente** — Filtros antes de girar: "Menos de 2 h", "Propuesta por Alex", "Nunca vista por ninguno". Con resultado → "¡Esa!" marca la película como "Viendo" o crea un plan para el lugar. · *Cierra el ciclo decidir → hacer.* · Media / M · 5 para la duración.
8. **Ruleta "match"** — Cada uno desliza (sí/no) sobre la lista por ver en su teléfono y la app muestra las coincidencias. La ruleta solo gira entre ellas. · *Decidir juntos sin que uno imponga.* · Media / M · sincronización de estado efímero.
9. **Lugares: planes** — Desde un lugar "Por ir": "Planear" → fecha y hora, crea una fecha tipo "plan" vinculada y aparece en el countdown. · *Une Lugares y Fechas, que hoy viven separados.* · Alta / M · `placeId` opcional en `SpecialDate`.
10. **Lugares: mapa** — Vista de mapa con los lugares por ir y los visitados (pines rojo/arena). · *"¿Qué tenemos cerca?" es la pregunta real un sábado.* · Media / M–L · geocodificar (o guardar lat/lng al pegar el enlace de Maps).
11. **Lugares: pegar enlace de Maps o Instagram** — Al pegar un enlace, rellenar nombre y zona automáticamente. · *Así se agregan lugares en la vida real: alguien manda un link.* · Media / M · parseo en el worker.
12. **Fechas: recordatorios push** — Aviso 7 días y 1 día antes, y el mismo día. Configurable por fecha. · *Sin avisos, la sección de fechas depende de abrir la app.* · Alta / M · Web Push (iOS 16.4+ instalada), VAPID en el worker y un cron trigger.
13. **Fechas: añadir al calendario** — Generar un `.ics` (recurrente para cumpleaños y aniversarios). · *Usan el calendario del iPhone a diario.* · Media / S · ninguna.
14. **Fechas: hitos automáticos** — "1.000 días juntos", "100 días desde…", calculados del aniversario. · *Pequeñas celebraciones sin esfuerzo.* · Baja / S · ninguna.
15. **Frases: autor por defecto y "frase del día" en notificación** — Preseleccionar a la otra persona; opcionalmente un push semanal con una frase guardada. · *Recuerdos que vuelven solos.* · Baja / S · 12 para el push.
16. **Estadísticas de pareja** — Ampliar a lugares (mejor café, zona favorita), fechas (racha de citas por mes) y "este mes" vs. el anterior. · *Las stats hoy solo hablan de películas.* · Media / M · ninguna.

### Nuevas secciones

17. **Hoy (nuevo Inicio)** — Feed contextual: próximo evento, "esta noche" (película sugerida), pendiente de calificar, novedades del otro y frase. Sin menú de tarjetas. · *Responde "¿qué nos toca?" al abrir.* · Alta / M · 2, 4.
18. **Recuerdos con fotos** — 1–3 fotos por película (la entrada del cine), lugar o fecha. Se muestran en la ficha y en un "carrusel de recuerdos" en *Nosotros*. · *Es lo que más calidez añade sin añadir interfaz.* · Alta / M–L · Cloudflare R2, compresión en el cliente.
19. **Línea de tiempo "Nosotros"** — Vista cronológica de todo lo vivido (películas vistas, lugares visitados, fechas pasadas, frases) agrupada por mes. · *Convierte los registros en una historia.* · Alta / M · ninguna (son datos existentes).
20. **"Hace un año"** — En Hoy, cuando aplique: "Hace un año vieron *Drive*". · *Nostalgia gratuita.* · Media / S · 19.
21. **Lista compartida (compras / mandados)** — Lista simple con check, que se sincroniza en vivo, con "quién lo agregó" y el último tachado deshacible. · *Es el uso diario más frecuente de una pareja que convive o planea.* · Alta / S–M · tabla nueva.
22. **Ideas de regalo (privadas)** — Cada uno guarda ideas para el otro y el otro **no las ve**. · *Muy de pareja; hoy seguramente vive en Notas.* · Alta / M · permisos por usuario en el worker.
23. **Bucket list / ideas de cita** — Cosas por hacer juntos que no son lugares ("aprender a hacer pasta", "ver un amanecer"). Se pueden mandar a la ruleta. · *Amplía Lugares sin forzar el modelo.* · Media / S · reutilizar el modelo de Lugares con `kind: 'idea'`.
24. **Gastos compartidos** — Registrar "pagó Sam 80.000 · cena La Trattoria", con saldo entre los dos y división 50/50 o personalizada. Se vincula opcionalmente a un lugar. · *Evita la conversación incómoda y conecta con los planes.* · Media / M · tabla nueva.
25. **Nota rápida "pensé en ti"** — Un mensaje corto que aparece arriba en Hoy del otro hasta que lo lee (con push opcional). · *Ritual pequeño, muy personal y de interfaz mínima.* · Media / S · 12 para el push.
26. **Check-in semanal** — Domingo: 3 preguntas cortas ("¿Qué fue lo mejor de la semana?", "¿Qué planeamos?"). Las respuestas se guardan en la línea de tiempo. · *Rituales de relación; opcional y ligero.* · Baja / M · 19.
27. **Viajes** — Un viaje agrupa fechas, lugares, gastos y fotos ("Cartagena dic 2026"). · *Es el gran evento de la pareja; hoy se dispersa en 3 secciones.* · Baja / L · 9, 18, 24.
28. **Wrapped anual** — En diciembre, un resumen animado: películas, lugares, frase del año y la peli más polémica. · *Momento especial de fin de año y fácil de compartir entre ellos.* · Baja / M · 16, 19.
29. **Búsqueda global** — Una lupa en *Nosotros* que busca en películas, lugares, frases y fechas. · *Con el tiempo los datos crecen.* · Media / M · ninguna.
30. **Respaldo / exportar** — Exportar todo a JSON o CSV desde la cuenta. · *Tranquilidad al migrar desde otra herramienta.* · Media / S · endpoint en el worker.

---

## 6. Plan recomendado

### Lote 1 — "Aligerar" (1–2 semanas)
Objetivo: el mismo producto, con la mitad de ruido visual. Sin cambios de datos.

1. **Tokens** (cambios 1–12): escala tipográfica, colores consolidados, regla "fondo o línea", espaciado de 4 pt, sin eyebrows y sin mayúsculas en las etiquetas, botón + en ghost.
2. **Listas sin caja**: Lugares (38), Fechas (44–46), Frases (58–59), Stats (55).
3. **Inicio** (18–24): countdown simplificado, frase sin caja y accesos como lista ligera.
4. **Tarjetas de película** (28–30): una línea de meta, sin nota triple y sin "L&J".
5. **Movimiento** (70–74): quitar el fundido de pestaña, el stagger y el heartbeat infinito.
6. **Errores**: overflow de la ruleta (49), título duplicado de la ruleta (50), contraste (11, 13, 79).
7. **Estados vacíos** (67–69).

Resultado esperado: en Inicio se pasa de 7 superficies con 5 rellenos a 1 superficie protagonista + texto; los tamaños de fuente bajan de 17 a 7; los bordes de 18 a unos 4.

### Lote 2 — "Ver antes que editar" + presencia del otro (2 semanas)
1. **Modo lectura** en las fichas (32, 37, 42, 47, feature 1) y **altas mínimas** con "Más detalles" (33, 41, 60).
2. **Flujo "Ya la vimos / Ya fuimos"** en un paso (34, 42).
3. **Deshacer** en lugar de `confirm()` (63, feature 3).
4. **Autoría y novedades** (feature 2) y **calificación pendiente / a ciegas** (feature 4).
5. Inicio pasa a ser **Hoy** (feature 17).

### Lote 3 — Planificar y recordar (3–4 semanas)
1. **Recordatorios push** (12) y **.ics** (13).
2. **Planes desde Lugares** (9).
3. **Lista compartida** (21) e **ideas de regalo privadas** (22).
4. **Reorganización de la navegación** en 4 pestañas con *Nosotros* (14, 16, 17).

### Lote 4 — Memorias (cuando lo anterior esté estable)
Fotos (18), línea de tiempo (19), "hace un año" (20), estadísticas de pareja (16), gastos (24), Wrapped (28) y viajes (27).

### Qué **no** hacer
- No cambiar la paleta ni la fuente: son la identidad.
- No agregar más tarjetas de colores a Inicio por cada feature nueva. Hoy tiene que seguir teniendo **un** protagonista; lo demás son filas de texto.
- No convertir cada sección en una pestaña: con 4 en la barra y el resto dentro de *Nosotros* alcanza.
