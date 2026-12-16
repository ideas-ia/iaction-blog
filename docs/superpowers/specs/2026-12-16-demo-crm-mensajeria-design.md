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
  - **Cliente:** solo ve un chat tipo celular y escribe como si fuera cliente de una empresa ficticia; la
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

### Empresa ficticia y escenario (decisión mía, corregible)

Una pyme chilena claramente ficticia (nombre inventado y genérico, por ejemplo "Ferretería Demo"; el
constructor verifica que no sea una empresa real conocida) con catálogo corto visible (5–8 productos con
precio en CLP) para que haya cotizaciones, reclamos y consultas de soporte creíbles. En inglés, el mismo
escenario traducido con montos en CLP formateados según el idioma.

### Modelo de datos del CRM (en memoria)

- **Contacto:** nombre, RUT, teléfono, correo, empresa (todos opcionales).
- **Conversación:** mensajes (autor cliente/empresa, texto, hora), estado no leído, etapa del embudo.
- **Análisis:** intención (`cotizacion`, `reclamo`, `soporte`, `otro`), urgencia (alta/normal), sentimiento
  (positivo/neutro/negativo), producto y monto detectados, resumen, respuesta sugerida, y el **origen** de
  cada campo (`regla` o `ia`) para poder mostrar qué afinó el modelo.
- **Embudo:** Nuevo → Calificado (hay datos de contacto o producto) → Cotizado (la empresa envió precio)
  → Cerrado. Los reclamos y soporte no avanzan en ventas: llevan etiqueta y prioridad en la bandeja.

### Motor de reglas (instantáneo)

Funciones puras en TypeScript, sin dependencias, con tests (`node --test`, como `lib/asistente/text.test.ts`;
agregar la ruta al script `test` de `package.json`). Se ejecuta sobre cada mensaje enviado, de inmediato.

- RUT chileno con dígito verificador válido (reutilizar `rutDv`/`formatRut` de `lib/extractor`).
- Montos (`$15.990`, `15990 pesos`, `15 mil`), correo, teléfono chileno (`+56 9 …`, `9 …`).
- Intención y urgencia por palabras clave en español e inglés ("cotizar", "precio", "reclamo",
  "no funciona", "urgente", "quote", "broken"…).
- Producto: coincidencia con el catálogo de la empresa ficticia.
- Regla de etapa: datos de contacto o producto → Calificado; mensaje de la empresa que incluye el precio
  de catálogo de un producto (lo sabe el código, no se lee del texto) → Cotizado. Cerrado es manual.
- Entre regla e IA gana el dato más reciente: un mensaje nuevo vuelve a aplicar reglas y luego el modelo.

### Análisis con el modelo local

- Reutilizar la carga y la cola de `components/speech-analysis.ts` (`loadAnalysis` y `ask`, exportando lo
  necesario) en vez de escribir una tercera copia del cargador de wllama. Prompts y esquema JSON propios
  en un módulo nuevo (p. ej. `lib/crm/`), con la misma técnica: ejemplo de una vuelta, gramática por
  esquema, `temperature: 0`, prompt en el idioma de la página.
- Se pide después de cada mensaje del cliente (no por tecla), una conversación a la vez; si llega otro
  mensaje mientras corre, se analiza solo la versión más reciente.
- Devuelve intención, urgencia, sentimiento, producto, monto, resumen y respuesta sugerida. El producto
  se restringe por esquema a los del catálogo (o ninguno).
- **Precios siempre del código, nunca del modelo:** el modelo no escribe montos. Su respuesta lleva un
  marcador (p. ej. `{precio}`) que el código reemplaza con el precio de catálogo del producto detectado;
  si la respuesta trae cifras de dinero, plazos o compromisos no permitidos por el prompt, se descarta y
  se usa la plantilla. Una IA que contradice el catálogo frente al cliente es un fracaso de la demo. Lo que el
  modelo cambia respecto de las reglas se marca visualmente ("IA afinó: soporte → reclamo") y con texto
  para lector de pantalla.
- Carga del modelo: botón explícito con el tamaño, barra de progreso y aviso de equipo modesto, igual que
  las otras demos. Mientras no carga, todo funciona con reglas y la respuesta automática usa plantillas.

### Respuestas de la empresa

- **Modo cliente:** la empresa responde sola. Con modelo: la respuesta sugerida, con indicador
  "escribiendo…" mientras se genera. Sin modelo: plantilla según la intención detectada por reglas (con
  precio del catálogo si se detectó producto).
- **Pantalla partida (pedido del usuario: "ambas"):** la misma respuesta (modelo o plantilla) aparece en el
  CRM con una cuenta regresiva de 10 s (decisión mía) y los botones **Enviar ahora**, **Editar** y
  **Pausar**. Editar o pausar detiene la cuenta hasta que el visitante envíe; si no toca nada, se envía
  sola y el chat del cliente muestra "escribiendo…" mientras tanto. Por accesibilidad (WCAG 2.2.1, tiempo
  ajustable) la cuenta se puede detener siempre, se anuncia una sola vez al aparecer ("Se enviará en 10
  segundos; puedes pausarla") y no segundo a segundo; con `prefers-reduced-motion` la barra no se anima,
  solo cambia el número.
- **Modo ejecutivo:** nada se envía solo; el visitante revisa, edita y envía la sugerencia. Los clientes
  guionados (3–4 casos: cotización, reclamo urgente con cliente molesto, consulta de soporte, uno ambiguo
  que el modelo reclasifica) siguen su guion paso a paso después de cada respuesta del ejecutivo, sin
  depender del contenido de esa respuesta.

### Pantallas

```
Elección de modo          Pantalla partida (escritorio)
┌──────────────────┐      ┌──────────────┬─────────────────────────────────────┐
│ ¿Cómo quieres     │      │ Chat cliente │ Bandeja │ Conversación │ Ficha CRM  │
│ probarlo?         │      │ ┌──────────┐ │ • Juan  │ ...mensajes  │ RUT ✓ regla│
│ [Soy el cliente]  │      │ │ burbujas │ │   urgente│              │ Intención  │
│ [Soy el ejecutivo]│      │ └──────────┘ │ • Ana   │ Sugerencia 7s│  IA afinó  │
│ [Ver ambos lados] │      │ [escribir…]  │         │[↗][✎][⏸]     │ Etapa [▾]  │
└──────────────────┘      └──────────────┴─────────────────────────────────────┘
                           Embudo: Nuevo(1) · Calificado(1) · Cotizado(0) · Cerrado(0)
```

En móvil la pantalla partida pasa a pestañas "Cliente / CRM" con un indicador de cambios nuevos en la otra.

### Integración en el sitio

- `app/[lang]/demos/demos.ts`: entrada `crm` con `live: true`, textos es/en (título, `preview`,
  descripción, mensaje de contacto con marcadores como las demás). Orden: con las disponibles.
- `lib/translations.ts`: bloque `crm` con `badge`, `ctaTitle`, `ctaText`, `cta` y los textos de la demo.
- `app/[lang]/demos/[slug]/page.tsx`: agregar `crm` a `wideDemos` (página ancha).
- `components/demo-preview.tsx`: ilustración de la card; su nombre accesible es el `preview` de la ficha.
- Analítica: mismos eventos que el asistente (`demo_activate`, `demo_ready`, `demo_error`) más uno al
  elegir modo (`demo_mode` con el modo) y uno al primer mensaje.
- Aviso de punto de partida: el texto común `t.demos.startingPoint`, más una línea propia: "La versión
  real se conecta a tu número de WhatsApp Business y a tu CRM".

### Accesibilidad

Mensajes nuevos anunciados con una región `aria-live` educada (uno por mensaje, no por tecla); cambios del
CRM resumidos en un anuncio corto ("Ficha actualizada: RUT detectado, etapa Calificado"); el control de
etapa es un `select`/menú accesible; foco visible; el indicador "escribiendo…" con texto oculto.

## Lo que queda al constructor

Estructura de componentes y archivos, nombres internos, estilos dentro del sistema de diseño existente
(`components/ui`), texto exacto de guiones, catálogo y plantillas, palabras clave concretas de las reglas,
diseño de la ilustración de la card, y si se exporta desde `speech-analysis.ts` o se mueve el cargador a
un módulo compartido.
