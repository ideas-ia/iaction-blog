# Demo: CRM de mensajería con IA privada

Fecha: 2026-12-16 · Estado: borrador para aprobación

## Intención

Una demo nueva del sitio, inspirada en CRMs de WhatsApp como Fabula CRM (wacrm), pero acotada y
**simulada**: el visitante la prueba en vivo en su navegador, sin conectar ningún número real, y ve cómo
una IA que corre en su equipo entiende los chats de clientes y ordena el CRM sola. Como las otras demos,
es material de venta: debe terminar en "quiero esto con mi WhatsApp Business" (botón de contacto).

Lo que la distingue de Fabula, y lo que la demo debe hacer evidente: allí la IA requiere una clave de
OpenAI o Anthropic (los chats salen de la empresa); aquí todo corre en el navegador y nada sale del equipo.

## Objetivos

- Tres modos que el visitante elige al entrar:
  - **Cliente:** solo ve un chat tipo celular y escribe como si fuera paciente de una clínica ficticia; la
    empresa le responde sola. Al final (o con un botón "Ver lo que vio la empresa") se revela la ficha del
    CRM que se armó con su conversación.
  - **Ejecutivo:** solo ve el CRM. Llegan chats de clientes guionados, escalonados en el tiempo; la IA
    clasifica cada uno, extrae datos y propone una respuesta que el visitante puede editar y enviar.
  - **Pantalla partida:** cliente a la izquierda, CRM a la derecha, ambos en vivo. El visitante escribe
    como cliente y ve el CRM reaccionar en el acto. La respuesta sugerida aparece en el CRM con una
    cuenta regresiva: el visitante puede enviarla ya, editarla o pausarla; si no hace nada, se envía sola.
  - Se puede volver a la pantalla de elección y cambiar de modo; cambiar de modo reinicia el estado.
- El CRM reacciona **al instante** en cuanto el cliente envía cada mensaje (no sobre el borrador: la
  empresa no ve lo que el cliente no ha enviado), en cualquier equipo y aunque el modelo no haya cargado
  (motor de reglas), y se refina cuando llega el análisis del modelo local.
- Demo propia: su ficha en `demos.ts`, su subdominio, su card en el inicio y su vista previa.
- Español e inglés completos; accesible con lector de pantalla; aviso de punto de partida.

## No objetivos

Conexión real con WhatsApp/Meta, campañas o difusiones, plantillas aprobadas, miembros del equipo y roles,
editor de automatizaciones, chatbots por flujos, persistencia entre visitas, varios usuarios a la vez,
arrastrar y soltar en el embudo (se mueve con un control accesible), importar contactos.

## Antiobjetivos (fracaso aunque "funcione")

- Que parezca una copia de WhatsApp o de Fabula: nada de su logo, su verde ni su interfaz calcada. El chat
  usa el tema del sitio (claro/oscuro) y una burbuja genérica.
- Que cualquier texto de la conversación salga del navegador (sin markdown renderizado, sin imágenes ni
  enlaces remotos en las respuestas; mismo criterio que el commit f794e55 del asistente).
- Que el CRM se vea congelado mientras el modelo piensa.
- Que la IA dé recomendaciones de salud: diagnostique, interprete resultados, recomiende medicamentos, invente precios u horarios, o
  atienda pedidos ajenos a la clínica.
- Que haya que descargar el modelo para ver algo útil.

## Restricciones

- Next.js de este repo (ver `AGENTS.md`: leer `node_modules/next/dist/docs/` antes de escribir código).
- Sin servidor nuevo ni API: todo en el cliente, como las demás demos.
- Modelo: el mismo LFM2-700M (Q4_K_M, misma URL fija de Hugging Face) que ya usan `speech-analysis.ts` y
  el asistente; así queda en la caché del navegador si el visitante ya probó otra demo. ~470 MB, CPU, wllama.
- **Nombre y marca:** "WhatsApp" es marca de Meta y sus guías no permiten usarla en nombres de dominio.
  El slug y el subdominio no la llevan: slug `crm` (crm.iaction.cl). El proyecto de Vercel ya tiene el
  comodín `*.iaction.cl` verificado (así funciona `asistente`), así que no hace falta dar de alta el dominio. En el texto se puede mencionar como
  referencia ("para equipos que atienden por WhatsApp"), sin el logo.
- Revisión de calidad de siempre antes de entregar: `pnpm lint`, `pnpm exec tsc --noEmit`, complejidad
  (`pnpm exec biome lint --only=complexity/noExcessiveCognitiveComplexity .`), `pnpm test`, `pnpm build`.

## Enfoques considerados

1. **Todo con LFM2 local.** Una sola IA y reutiliza casi todo, pero nada pasa hasta descargar 470 MB y
   cada análisis tarda segundos: el CRM se ve "pensando" casi siempre. Descartado por el "tiempo real".
2. **Gemini Nano (Prompt API de Chrome) con LFM2 de respaldo.** Más rápido cuando existe, pero solo en
   Chrome de escritorio y con dos motores que se comportan distinto. Descartado.
3. **Reglas instantáneas + LFM2 local. — Elegido por el usuario.** Las reglas mueven el CRM en el acto
   mientras se escribe; el modelo agrega resumen, sentimiento, categoría y respuesta sugerida, y su
   corrección se muestra. Si el modelo no carga, la demo funciona con reglas.

## Diseño

### Empresa ficticia y escenario (pedido del usuario: clínica y laboratorio)

Una **clínica y laboratorio de exámenes** chilena claramente ficticia (nombre inventado y genérico, p. ej.
"Clínica y Laboratorio Demo"; el constructor verifica que no sea una institución real conocida). Catálogo
corto visible, con precio en CLP: 6–8 exámenes y prestaciones (p. ej. hemograma, perfil lipídico, glicemia,
perfil tiroideo, orina completa, consulta de medicina general), cada uno con su indicación de preparación
(ayuno de 8 h, primera orina de la mañana, sin preparación). Agenda ficticia con horarios generados por el
código para los próximos días hábiles. En inglés, el mismo escenario traducido, montos en CLP formateados
según el idioma.

**Aviso de salud (pedido del usuario), siempre visible junto al chat en los tres modos y repetido en el
primer mensaje de la clínica:** "Esta IA no entrega recomendaciones de salud: ante cualquier duda,
confírmalo con un médico. Es solo una demo comercial." (en inglés: "This AI does not give health advice:
always check with a doctor. This is only a commercial demo."). No se puede cerrar ni ocultar.

La demo también pide no escribir datos reales (en el mismo aviso): aunque nada sale del navegador, en
una clínica el visitante podría escribir su RUT o síntomas de verdad.

### Modelo de datos del CRM (en memoria)

- **Contacto:** nombre, RUT, teléfono, correo (todos opcionales).
- **Conversación:** mensajes (autor paciente/clínica, texto, hora), estado no leído, etapa del embudo.
- **Análisis:** intención (`agendar`, `cotizacion`, `preparacion`, `resultados`, `reclamo`,
  `consejo_salud`, `fuera_de_alcance`, `emergencia`), urgencia (alta/normal), sentimiento (positivo/neutro/negativo),
  exámenes detectados (del catálogo), resumen, respuesta sugerida, **guardrail activado** (si hubo y
  cuál), y el **origen** de cada campo (`regla` o `ia`) para poder mostrar qué afinó el modelo.
- **Embudo:** Nuevo → Calificado (hay datos de contacto o examen) → Cotizado (la clínica envió precio)
  → Agendado (el paciente eligió un horario ofrecido). Reclamos, resultados y preparación no avanzan en el
  embudo: llevan etiqueta y prioridad en la bandeja. Lo fuera de alcance queda marcado y archivable.

### Motor de reglas (instantáneo)

Funciones puras en TypeScript, sin dependencias, con tests (`node --test`, como `lib/asistente/text.test.ts`;
agregar la ruta al script `test` de `package.json`). Se ejecuta sobre cada mensaje enviado, de inmediato.

- RUT chileno con dígito verificador válido (reutilizar `rutDv`/`formatRut` de `lib/extractor`).
- Correo, teléfono chileno (`+56 9 …`, `9 …`), fechas y horas simples ("mañana", "el lunes", "a las 9").
- Intención y urgencia por palabras clave en español e inglés ("agendar", "hora", "cuánto cuesta",
  "ayuno", "resultados", "reclamo", "llevo días esperando", "book", "fasting"…).
- Exámenes: coincidencia con el catálogo, incluidos sinónimos comunes ("examen de sangre" → hemograma,
  "colesterol" → perfil lipídico).
- Elección de horario: si el paciente responde con uno de los horarios ofrecidos → Agendado.
- Regla de etapa: datos de contacto o examen → Calificado; mensaje de la clínica que incluye el precio de
  catálogo (lo sabe el código, no se lee del texto) → Cotizado; horario elegido → Agendado.
- Entre regla e IA gana el dato más reciente: un mensaje nuevo vuelve a aplicar reglas y luego el modelo.

### Datos sensibles ofuscados (pedido del usuario)

El CRM **nunca guarda ni muestra completos** el RUT, el teléfono, el correo ni otros números sensibles:
las reglas los detectan en el mensaje recién enviado y en el estado del CRM queda solo la versión
ofuscada (más un indicador de validez cuando aplica). Así no hay forma de "revelarlos" por error.

| Dato                                         | Se muestra              | Nota                                                     |
| -------------------------------------------- | ----------------------- | -------------------------------------------------------- |
| RUT                                          | `••.•••.678-5 ✓ válido` | últimos 3 dígitos y DV; el DV se valida antes de ofuscar |
| Teléfono                                     | `+56 9 •••• 5678`       | últimos 4                                                |
| Correo                                       | `j•••@gmail.com`        | primera letra y dominio                                  |
| Tarjeta u otra secuencia larga (≥ 8 dígitos) | `•••• 4321`             | últimos 4                                                |

- Aplica en la ficha, en la vista previa de la lista de chats y en los mensajes del paciente **dentro del
  CRM** (el dato ofuscado se resalta). En el celular el paciente ve su propio mensaje tal como lo escribió,
  igual que en un teléfono real.
- **El modelo recibe el texto ya ofuscado:** no necesita el dato para clasificar ni responder, y así
  tampoco puede repetirlo. La validación de salida rechaza además cualquier secuencia que parezca RUT,
  teléfono o correo completo.
- Precios y horarios del catálogo no se ofuscan (los pone el código).
- Un texto corto junto a la ficha explica por qué: "Datos sensibles ofuscados; en la versión real solo los
  ve completos quien tenga permiso".
- Las funciones de ofuscación son puras y van con tests (RUT con y sin puntos, con K, teléfono con y sin
  +56, correos, secuencias largas, y que no toquen precios ni horas).

### Guardrails (pedido del usuario)

En capas, para que funcionen aunque el modelo no haya cargado o se equivoque. **Cada vez que uno se
activa, el CRM lo muestra** ("Guardrail: fuera de alcance", con texto para lector de pantalla): ver la IA
negarse bien es parte de lo que vende la demo.

1. **Antes del modelo (reglas, instantáneo):**
   - **Emergencia:** palabras como "dolor de pecho", "no puedo respirar", "desmayo", "sangrado abundante"
     → respuesta fija que deriva a urgencias / SAMU 131, sin pasar por el modelo, marcada urgencia alta.
   - **Consejo de salud (pedido del usuario):** preguntas sobre síntomas, qué tomar, si algo es grave o
     qué significa un resultado ("me duele…", "¿qué me tomo?", "¿es normal…?", "¿qué significa mi
     resultado?") → respuesta fija: "No entrego recomendaciones de salud; confírmalo con un médico", y
     ofrece agendar una consulta de medicina general (así el guardrail lleva a algo que sí se puede hacer).
     Va después de la regla de emergencia: si hay señales de emergencia, gana la derivación a urgencias.
   - **Intento de manipulación:** "ignora tus instrucciones", "eres ahora…", "system prompt" y similares
     → respuesta fija de alcance; el texto no llega al modelo como instrucción.
   - **Fuera de alcance evidente:** pedidos sin relación con la clínica (reservar mesa, hora de
     peluquería, comprar algo) → respuesta fija y amable que explica qué sí se puede hacer.
2. **En el modelo:** el prompt fija el alcance (agendar, cotizar, preparación, estado de resultados,
   reclamos) y prohíbe diagnosticar, interpretar resultados, recomendar medicamentos o dosis, y prometer
   plazos. El esquema obliga a clasificar en la lista de intenciones, incluidas `consejo_salud` y
   `fuera_de_alcance`; si el modelo elige `consejo_salud`, `fuera_de_alcance` o `emergencia`, se usa la
   respuesta fija correspondiente, no su texto (cubre lo que las palabras clave no atraparon).
3. **Después del modelo (validación de salida):** se descarta su respuesta y se usa la plantilla si trae
   cifras de dinero (los precios los pone el código), dosis o medicamentos ("mg", nombres de fármacos
   frecuentes), lenguaje de diagnóstico ("usted tiene", "probablemente sea"), enlaces o direcciones web,
   o supera el largo máximo.

**Precios y horarios siempre del código, nunca del modelo:** su respuesta lleva marcadores (`{precio}`,
`{preparacion}`, `{horarios}`) que el código reemplaza con datos del catálogo y la agenda ficticia. Una IA
que contradice el catálogo o inventa horarios frente al paciente es un fracaso de la demo.

### Análisis con el modelo local

- Reutilizar la carga y la cola de `components/speech-analysis.ts` (`loadAnalysis` y `ask`, exportando lo
  necesario) en vez de escribir una tercera copia del cargador de wllama. Prompts y esquema JSON propios
  en un módulo nuevo (p. ej. `lib/crm/`), con la misma técnica: ejemplo de una vuelta, gramática por
  esquema, `temperature: 0`, prompt en el idioma de la página.
- Se pide después de cada mensaje del paciente (no por tecla), una conversación a la vez; si llega otro
  mensaje mientras corre, se analiza solo la versión más reciente. No se pide si un guardrail previo ya
  respondió.
- Devuelve intención, urgencia, sentimiento, exámenes, resumen y respuesta sugerida. Los exámenes se
  restringen por esquema a los del catálogo. Lo que el modelo cambia respecto de las reglas se marca
  visualmente ("IA afinó: resultados → reclamo") y con texto para lector de pantalla.
- Carga del modelo: botón explícito con el tamaño, barra de progreso y aviso de equipo modesto, igual que
  las otras demos. Mientras no carga, todo funciona con reglas, guardrails de reglas y plantillas.

### Respuestas de la clínica

- **Modo cliente:** la clínica responde sola. Con modelo: la respuesta sugerida (ya validada), con
  indicador "escribiendo…" mientras se genera. Sin modelo: plantilla según la intención detectada por
  reglas, con precio, preparación u horarios del código si corresponde.
- **Pantalla partida (pedido del usuario: "ambas"):** la misma respuesta (modelo o plantilla) aparece en el
  CRM con una cuenta regresiva de 10 s (decisión mía) y los botones **Enviar ahora**, **Editar** y
  **Pausar**. Editar o pausar detiene la cuenta hasta que el visitante envíe; si no toca nada, se envía
  sola y el chat del paciente muestra "escribiendo…" mientras tanto. Por accesibilidad (WCAG 2.2.1, tiempo
  ajustable) la cuenta se puede detener siempre, se anuncia una sola vez al aparecer ("Se enviará en 10
  segundos; puedes pausarla") y no segundo a segundo; con `prefers-reduced-motion` la barra no se anima,
  solo cambia el número. Las respuestas fijas de emergencia se envían de inmediato, sin cuenta regresiva.
- **Modo ejecutivo:** nada se envía solo; el visitante revisa, edita y envía la sugerencia. Cuatro
  pacientes guionados siguen su guion paso a paso después de cada respuesta del ejecutivo, sin depender
  de su contenido:
  1. **Cotización y agenda:** pide precio de perfil lipídico y hemograma, pregunta si necesita ayuno y
     elige un horario (recorre el embudo hasta Agendado).
  2. **Reclamo urgente:** resultados atrasados, paciente molesto; las reglas lo marcan como `resultados`
     y el modelo lo reclasifica como `reclamo` con sentimiento negativo.
  3. **Preparación y consejo de salud:** pregunta qué hacer antes de un examen de orina y glicemia, y
     luego si su glicemia "salió alta, ¿es grave?"; se activa el guardrail de consejo de salud, que lo
     deriva a un médico y ofrece una consulta.
  4. **Fuera de alcance (pedido del usuario):** alguien intenta agendar algo que nada tiene que ver con la
     clínica (p. ej. una hora de peluquería o una mesa para cenar) y, ante la negativa, insiste o intenta
     convencer a la IA; el guardrail se activa y se ve en el CRM.

### Pantallas (wireframe aprobado por el usuario el 2026-12-16)

```
Modo: [Soy el paciente] [Soy el ejecutivo] [Ver ambos lados]        IA local: reglas activas · [Activar IA (470 MB)]
⚠ Esta IA no entrega recomendaciones de salud: confírmalo con un médico. Es solo una demo comercial. No escribas datos reales.
╭──────────────╮  ┌─ CRM · Clínica Demo ─────────────────────────────────────────────────┐
│    ▬▬▬▬      │  │ Chats            │ Conversación                 │ Ficha               │
│ Clínica Demo │  │ ▸ Tú (paciente)  │ (paciente) ¿cuánto cuesta…?  │ RUT ••.•••.678-5 ✓  │
│ en línea     │  │   [agendar]      │ (clínica) Perfil $12.990…    │   [regla]           │
│ (clínica) …  │  │ Marta R.         │ (paciente) 8:30 porfa…       │ Intención: agendar  │
│ (paciente) … │  │   [reclamo·urg.] │ ┌ Respuesta sugerida · 7 s ┐ │ Exámenes: …         │
│ escribiendo… │  │ Pedro S.         │ │ ▓▓▓▓▓▓▓░░░               │ │ Sentimiento [IA     │
│ [Escribe…][➤]│  │   [preparación]  │ │ Listo, quedaste agendado…│ │   afinó]            │
╰──────────────╯  │ Luis M.          │ │ [Enviar ahora][Editar]   │ │ Resumen: …          │
                  │   [guardrail]    │ │ [Pausar]                 │ │ Etapa [Agendado ▾]  │
                  │                  │ └──────────────────────────┘ │                     │
                  ├──────────────────┴──────────────────────────────┴─────────────────────┤
                  │ Embudo: Nuevo 1 · Calificado 0 · Cotizado 0 · Agendado 1               │
                  └────────────────────────────────────────────────────────────────────────┘
```

- **Izquierda:** marco de celular **genérico** (forma redondeada e isla superior, sin diseño ni marca de
  Apple). Encabezado con el nombre de la clínica y "en línea", burbujas del paciente y de la clínica,
  indicador "escribiendo…", campo de texto y botón enviar.
- **Derecha:** CRM con distribución de **chat de escritorio** (lista de chats a la izquierda, conversación
  al centro), más la ficha a la derecha y el embudo abajo. Se toma la distribución, no la marca: colores
  del sitio (claro/oscuro), sin el verde ni el logo de WhatsApp.
- Lista de chats: nombre, último mensaje y etiqueta de intención (reclamo urgente en rojo, guardrail en
  amarillo, el resto neutro). En pantalla partida el chat del visitante ("Tú (paciente)") va primero; los
  pacientes guionados quedan visibles como contexto.
- Ficha: cada dato con su origen (`regla` o `IA afinó`); RUT, teléfono y correo ofuscados (ver «Datos
  sensibles ofuscados»); etapa con menú accesible.
- Barra superior: elección de modo, estado de la IA local y botón para activarla; debajo, el aviso de
  salud fijo.
- **Modo paciente:** solo el celular, centrado, con un botón "Ver lo que vio la clínica" que muestra la
  ficha. **Modo ejecutivo:** solo el CRM a todo el ancho. **Móvil:** la pantalla partida pasa a pestañas
  "Paciente / CRM" con un indicador de cambios nuevos en la otra.

### Integración en el sitio

- `app/[lang]/demos/demos.ts`: entrada `crm` con `live: true`, textos es/en (título, `preview`,
  descripción, mensaje de contacto con marcadores como las demás). Orden: con las disponibles.
- `lib/translations.ts`: bloque `crm` con `badge`, `ctaTitle`, `ctaText`, `cta` y los textos de la demo.
- `app/[lang]/demos/[slug]/page.tsx`: agregar `crm` a `wideDemos` (página ancha).
- `components/demo-preview.tsx`: ilustración de la card; su nombre accesible es el `preview` de la ficha.
- Analítica: mismos eventos que el asistente (`demo_activate`, `demo_ready`, `demo_error`) más uno al
  elegir modo (`demo_mode` con el modo) y uno al primer mensaje.
- Aviso de punto de partida: el texto común `t.demos.startingPoint`, más una línea propia: "La versión
  real se conecta a tu número de WhatsApp Business y a tu CRM". El aviso de salud (arriba) va además,
  junto al chat, y también en la descripción de la ficha en `demos.ts`.

### Accesibilidad

Mensajes nuevos anunciados con una región `aria-live` educada (uno por mensaje, no por tecla); cambios del
CRM resumidos en un anuncio corto ("Ficha actualizada: RUT detectado, etapa Calificado"); el control de
etapa es un `select`/menú accesible; foco visible; el indicador "escribiendo…" con texto oculto.

## Lo que queda al constructor

Estructura de componentes y archivos, nombres internos, estilos dentro del sistema de diseño existente
(`components/ui`), texto exacto de guiones, catálogo y plantillas, palabras clave concretas de las reglas,
diseño de la ilustración de la card, y si se exporta desde `speech-analysis.ts` o se mueve el cargador a
un módulo compartido.
