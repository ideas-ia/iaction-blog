export type Locale = "es" | "en";

export const translations = {
  es: {
    // Navbar
    meta: {
      title: "iaction | Ingeniería de IA, automatización y sistemas inteligentes",
      description:
        "Estudio de IA aplicada: diseñamos, desarrollamos e integramos sistemas de inteligencia artificial que automatizan operaciones, conectan plataformas y transforman datos en decisiones.",
      ogLocale: "es_CL",
      skipLink: "Saltar al contenido principal",
    },
    nav: {
      services: "Servicios",
      solutions: "Soluciones",
      process: "Proceso",
      demos: "Demos",
      faq: "FAQ",
      contact: "Contacto",
      openMenu: "Abrir menú",
      closeMenu: "Cerrar menú",
    },

    // Hero
    hero: {
      badge: "Intelligence into Action",
      titleStart: "¿Ya probaste IA en tu empresa? ",
      titleAccent: "Te ayudamos a dar el siguiente paso",
      description:
        "Somos ingenieros de IA que trabajan dentro de tu equipo para llevar tu piloto a producción, con tus datos bajo tu control.",
      ctaQuote: "Revisemos tu piloto",
      ctaCases: "Ver demos",
      microcopy: "Respuesta en menos de 24 horas \u00b7 Sin compromisos",
    },

    // Problems
    problems: {
      label: "Después del piloto",
      title: "Dónde se atascan los proyectos de IA",
      items: [
        {
          title: "Tu prototipo funciona en la demo, pero no en la operación",
          description:
            "Con datos reales, más volumen y casos fuera de lo común aparecen los errores, las demoras y los costos que la prueba no mostró.",
        },
        {
          title: "No sabes si tus datos están seguros",
          description:
            "Tu equipo ya usa herramientas de IA con información de clientes, y no está claro dónde queda guardada ni quién puede verla.",
        },
        {
          title: "Nadie en el equipo puede mantenerlo",
          description:
            "Lo armó una persona entusiasta o un proveedor que ya no está. Cuando falla o cambia un modelo, no hay quién lo ajuste.",
        },
      ],
    },

    // Por qué un equipo chico
    team: {
      label: "Por qué un equipo chico",
      title: "Un equipo independiente que trabaja dentro del tuyo",
      items: [
        {
          title: "Hablas con quien construye",
          description:
            "Sin intermediarios ni capas de gestión: la persona que entiende tu problema es la misma que escribe el código.",
        },
        {
          title: "Semanas, no trimestres",
          description:
            "Partimos de lo que ya probaste y avanzamos en entregas cortas que puedes usar y evaluar en tu operación.",
        },
        {
          title: "El código y los modelos quedan contigo",
          description:
            "Lo que construimos queda en tus cuentas y en tu infraestructura, documentado para que tu equipo lo pueda mantener.",
        },
        {
          title: "Seguimos el ritmo de la IA por ti",
          description:
            "Lo que ayer era vanguardia, mañana puede estar atrasado o salir caro, y quizá ya exista una alternativa más económica. Comparar modelos, medir costos y decidir cuándo conviene cambiar: esas búsquedas y preocupaciones déjanoslas a nosotros.",
        },
      ],
    },

    // Services
    services: {
      label: "Servicios",
      title: "Tres líneas de trabajo, un foco: IA aplicada",
      items: [
        {
          title: "AI Solutions",
          summary: "Agentes, RAG y asistentes empresariales",
          benefits: [
            "Agentes que ejecutan tareas sobre tus sistemas",
            "Asistentes con RAG sobre tu documentación interna",
            "Modelos LLM elegidos según costo, latencia y privacidad",
            "Evaluación y monitoreo de calidad en producción",
          ],
        },
        {
          title: "Intelligent Automation",
          summary: "Workflows, integraciones y automatización documental",
          benefits: [
            "Extracción de datos de facturas, órdenes de compra y contratos",
            "Flujos de trabajo que conectan tus plataformas actuales",
            "Integraciones vía APIs y webhooks",
            "Revisión humana donde el riesgo lo exige",
          ],
        },
        {
          title: "Data Intelligence",
          summary: "Speech analytics, extracción de información y dashboards",
          benefits: [
            "Transcripción y análisis de interacciones de contact center",
            "Clasificación de temas, motivos y sentimiento",
            "Dashboards con los indicadores de tu operación",
            "Reportes accionables generados automáticamente",
          ],
        },
      ],
    },

    // Solutions
    solutions: {
      label: "Soluciones",
      title: "Dónde aplicamos IA",
      subtitle: "Los tipos de proyectos que diseñamos e implementamos para empresas.",
      items: [
        {
          title: "Transcripción, Categorización y Análisis de Atenciones",
          description:
            "Procesamos automáticamente interacciones de contact center, chatbots y atención presencial. Extraemos insights, clasificamos temas y generamos reportes accionables con IA.",
          tags: ["Contact Center", "Chatbots", "Presencial"],
        },
        {
          title: "Procesamiento Documental",
          description:
            "Extraemos RUT, montos, fechas e ítems de facturas, órdenes de compra, cotizaciones y contratos, y los cargamos directo en tus sistemas.",
          tags: ["Facturas", "Contratos", "OCR + LLM"],
        },
        {
          title: "Asistentes y Agentes Empresariales",
          description:
            "Asistentes que responden con la información de tu empresa (RAG) y agentes que ejecutan tareas sobre tus sistemas, con trazabilidad de cada acción.",
          tags: ["RAG", "Agentes", "LLM"],
        },
        {
          title: "Reportes y Analítica",
          description:
            "Dashboards automatizados, reportes inteligentes y analítica predictiva. Transformamos datos brutos en decisiones estratégicas con modelos de IA avanzados.",
          tags: ["Dashboards", "Predicción", "KPIs"],
        },
        {
          title: "Integraciones",
          description:
            "Conectamos tus sistemas y herramientas existentes con soluciones de IA. APIs, webhooks, automatizaciones entre plataformas y flujos de datos en tiempo real.",
          tags: ["APIs", "Webhooks", "Automatización"],
        },
      ],
    },

    // Process
    process: {
      label: "Proceso",
      title: "De la idea a la solución en 4 pasos",
      steps: [
        {
          title: "Consultoría",
          description:
            "Analizamos tu negocio, identificamos oportunidades de automatización y definimos objetivos claros.",
        },
        {
          title: "Diseño",
          description:
            "Creamos la arquitectura de la solución, seleccionamos las tecnologías óptimas y planificamos cada fase.",
        },
        {
          title: "Implementación",
          description:
            "Desarrollamos e integramos la solución con tus sistemas actuales, con pruebas rigurosas en cada etapa.",
        },
        {
          title: "Soporte",
          description:
            "Monitoreo continuo, optimización y soporte técnico para asegurar que todo funcione al máximo rendimiento.",
        },
      ],
    },

    // Tech Marquee
    tech: {
      label: "Tecnologías",
      title: "Herramientas que impulsan nuestras soluciones",
    },

    // Demos
    demos: {
      label: "Demos",
      title: "Prueba la IA aplicada a tu operación",
      subtitle:
        "Así se ve un piloto: pruébalo en tu navegador, sin instalar nada y sin que tus datos salgan de tu equipo. Llevarlo a tu operación es nuestro trabajo. Para los demos que vienen, pide acceso anticipado.",
      soon: "Próximamente",
      request: "Solicitar demo o unirme a la lista de espera",
      back: "Volver a iaction",
      home: "iaction, ir al inicio",
      otherLanguage: "English",
      startingPoint:
        "Este demo es un punto de partida: corre por completo en tu equipo, así que los resultados y los tiempos dependen del dispositivo, y se sostiene por sí solo en un computador dedicado. Pero cuando la operación crece a 500, 1.000 o 2.500 archivos o grabaciones al día, la realidad es distinta: hay que escalar a la nube, con modelos de vanguardia y más capacidad. Para eso estamos nosotros: para ayudarte a dar el siguiente paso.",
      live: "Pruébala ahora",
    },

    // Demo de speech analytics
    speech: {
      badge: "100 % local · tu audio no sale del navegador",
      activate: "Activar demo",
      activateNote: "Descarga única de 208 MB (modelo de voz). Queda guardado en tu navegador.",
      downloading: "Descargando modelo…",
      preparing: "Preparando el modelo…",
      mic: "Hablar por micrófono",
      sample: "Reproducir llamada de ejemplo",
      upload: "Subir audio",
      filesHint:
        "Elige un audio para reproducirlo y transcribirlo. Se procesa en tu equipo: no se sube a ningún servidor.",
      playFile: "Reproducir y transcribir",
      stop: "Detener",
      placeholder: "La transcripción aparecerá aquí mientras hablas.",
      listening: "Escuchando…",
      words: "palabras",
      speed: "veces más rápido que el audio",
      sent: "bytes de audio enviados",
      errorModel: "No se pudo cargar el modelo. Revisa tu conexión y vuelve a intentarlo.",
      errorMic: "No se pudo acceder al audio. Revisa los permisos del micrófono en tu navegador.",
      errorFile: "No se pudo reproducir el archivo. Prueba con otro formato, como MP3, WAV o M4A.",
      diar: "Distinción de hablantes",
      modes: { none: "Sin distinción", channel: "Por canal", voice: "Por voz" },
      modeHints: {
        none: "Solo transcripción, sin etiquetar quién habla.",
        channel:
          "Cada canal del audio es un hablante, como en las grabaciones estéreo de un contact center. Con la llamada de ejemplo o con tus audios estéreo.",
        voice:
          "Agrupa las frases por huella de voz con un segundo modelo local (descarga única de 40 MB).",
      },
      channels: ["Agente", "Cliente"],
      speaker: "Hablante",
      downloadingSpeaker: "Descargando modelo de voces…",
      seekHint:
        "Haz clic en una palabra o en el tiempo de una frase para escuchar desde ese instante.",
      playFrom: "Reproducir desde",
      exportAudio: "Descargar audio (WAV)",
      exportJson: "Descargar transcripción (JSON)",
      analysisTitle: "Análisis con IA",
      analysisEnable: "Activar análisis con IA",
      analysisNote:
        "Sentimiento frase a frase y triaje de la llamada con un modelo de lenguaje local. Descarga única de 469 MB.",
      analysisDownloading: "Descargando modelo de análisis…",
      analysisReady:
        "Activo: cada frase se etiqueta con su sentimiento y, al terminar, puedes pedir el triaje de la llamada.",
      sentiments: { negative: "Negativo", neutral: "Neutro", positive: "Positivo" },
      triage: "Triaje de la llamada",
      aspects: "Otros aspectos a evaluar (hasta 3, separados por coma)",
      aspectsPlaceholder: "plazo comprometido, compensación ofrecida",
      analyze: "Analizar llamada",
      analyzing: "Analizando…",
      fields: {
        summary: "Resumen",
        reason: "Motivo",
        category: "Clasificación",
        satisfaction: "Satisfacción",
        resolution: "Resolución",
      },
      categories: {
        billing: "Facturación",
        support: "Soporte técnico",
        sales: "Ventas",
        cancellation: "Cancelación",
        other: "Otro",
      },
      satisfactions: { high: "Alta", medium: "Media", low: "Baja" },
      resolutions: { resolved: "Resuelto", pending: "Pendiente", unresolved: "No resuelto" },
      errorAnalysis: "No se pudo ejecutar el análisis. Vuelve a intentarlo.",
      sentiment: "Sentimiento",
      transcript: "Transcripción",
      recordingLabel: "Audio de la sesión",
      exportFile: "transcripcion.json",
      sampleSrc: "/audio/llamada-ejemplo.m4a",
    },

    // Demo: extractor de documentos
    extractor: {
      badge: "Demo · 100 % en tu navegador",
      privacy:
        "Tu documento no sale de tu equipo: los modelos se descargan una vez y corren localmente.",
      upload: "Sube o arrastra fotos, escaneos, PDF o XML",
      uploadHint:
        "Facturas, boletas, órdenes de compra o cotizaciones en JPG, PNG o PDF, o el XML de la factura electrónica",
      sample: "Probar con ejemplos: 3 facturas y 1 XML",
      change: "Cambiar archivos",
      preview: "Documento a procesar",
      engines: {
        tesseract: {
          tag: "Rápido",
          description: "OCR clásico en WebAssembly. Liviano y veloz en escaneos limpios.",
        },
        paddle: {
          tag: "Preciso",
          description:
            "Redes neuronales de detección y reconocimiento (ONNX). Mejor con fotos y boletas.",
        },
        granite: {
          tag: "Avanzado",
          description:
            "Modelo de visión y lenguaje de IBM que entiende la estructura y las tablas del documento.",
        },
      },
      run: "Probar",
      compare: "Comparar los 3",
      download: "Descargar y probar",
      noWebgpu: "Requiere WebGPU: prueba con Chrome o Edge de escritorio.",
      status: {
        idle: "Sin ejecutar",
        loading: "Descargando modelo…",
        running: "Leyendo documento…",
        done: "Listo",
        error: "No se pudo ejecutar en este navegador",
        cancelled: "Detenido",
      },
      fields: {
        tipo: "Tipo",
        folio: "Folio",
        emisor: "RUT emisor",
        receptor: "RUT receptor",
        fecha: "Fecha",
        neto: "Neto",
        iva: "IVA",
        total: "Total",
        cuadra: "Neto + IVA = Total",
      },
      yes: "Cuadra",
      no: "No cuadra",
      found: "campos encontrados",
      pickFields: "Datos a extraer",
      stepDoc: "Documento",
      stepCompare: "Compara los motores",
      compareHint: "Sube un documento o prueba con los ejemplos para comparar los tres motores.",
      selected: "seleccionados",
      customize: "Personalizar",
      detectHint: "¿No sabes qué datos trae el documento?",
      resultsCta: {
        title: "¿Funcionaría con tus documentos?",
        text: "Lo ajustamos a tus formatos y lo conectamos a tu ERP o planilla. La primera asesoría es gratuita.",
      },
      customLabel: "Agregar un campo a extraer",
      customPlaceholder: "Otro campo: Giro, Dirección, Condición de pago…",
      customHint:
        "Los campos que agregues se buscan por su etiqueta en el texto leído y se toma el valor que la sigue.",
      add: "Agregar",
      remove: "Quitar",
      correct: "correctos",
      ok: "Correcto",
      wrong: "Incorrecto",
      expected: "Se esperaba",
      notFound: "No encontrado",
      skipped:
        "Algunos archivos se omitieron: no son imágenes, PDF ni XML de documentos del SII, o no se pudieron leer.",
      preparing: "Preparando documentos…",
      page: "pág.",
      xml: {
        tag: "Exacto",
        description:
          "Lectura directa del XML de la factura electrónica (DTE del SII): sin OCR ni margen de error.",
        preview: "XML del SII: los datos se leen directo del archivo, sin OCR.",
      },
      showBoxes: "Ver en la imagen",
      located: "valores ubicados por el modelo",
      stop: "Detener",
      stopping: "Deteniendo…",
      summary: "Resumen por documento",
      docs: "documentos",
      detect: "Sugerir datos desde el documento",
      detecting: "Detectando campos…",
      reviewTitle: "Campos detectados: ¿qué extraemos?",
      reviewHint:
        "Los encontramos con el motor Preciso en el documento actual. Al aprobar se ejecutan los 3 motores sobre todos los documentos.",
      nothing: "No detectamos campos en este documento.",
      approve: "Aprobar y extraer",
      cancel: "Cancelar",
      processing: "documento",
      export: "Exportar",
      cols: {
        doc: "Documento",
        engine: "Motor",
        model: "Modelo",
        seconds: "Tiempo (s)",
        correct: "Correctos",
      },
      firstRun: "incluye descarga",
      rawText: "Ver texto leído",
      ctaTitle: "Llévalo a tu operación",
      ctaText:
        "Te ayudamos a elegir el motor adecuado, lo ajustamos a tus formatos (incluidos los ítems de cada documento) y lo integramos a tu ERP, planillas o flujos de aprobación. La primera asesoría es gratuita y sin compromiso.",
      cta: "Agenda tu asesoría gratuita",
    },

    // Demo: asistente privado de documentos
    asistente: {
      badge: "Demo · 100 % en tu navegador",
      activate: "Activar demo",
      activateNote:
        "Descarga única de unos 700 MB (modelos de lenguaje y de búsqueda). Quedan guardados en tu navegador. Funciona mejor en un computador.",
      modestDevice:
        "Este equipo parece un teléfono o tiene poca memoria: los modelos pueden tardar mucho o no llegar a cargar.",
      downloading: "Descargando los modelos…",
      preparing: "Preparando los modelos…",
      errorModel: "No se pudieron descargar los modelos. Revisa tu conexión e inténtalo de nuevo.",
      privacy:
        "Nada de lo que cargues sale de tu equipo: los documentos, el audio y las preguntas se procesan en tu navegador.",
      offline:
        "Compruébalo: con los modelos ya cargados puedes desconectar internet, y preguntar o agregar textos sigue funcionando. Los PDF, las imágenes y el audio necesitan conexión la primera vez que los usas.",
      models: "Modelos en uso",
      llm: "Lenguaje",
      embedder: "Búsqueda",
      asr: "Transcripción",
      docs: "Documentos",
      docsHelp:
        "Agrega un texto, una imagen, un PDF o una grabación; también puedes arrastrar los archivos a la página. Las grabaciones se transcriben antes de guardarse, y la primera descarga además el modelo de transcripción (208 MB). Los documentos se borran al recargar la página.",
      docTitle: "Título",
      source: "Origen del contenido",
      text: "Texto",
      audio: "Audio",
      textTab: "Texto o archivo",
      fromFile: "Leer desde un archivo (opcional)",
      fromFileHelp:
        "El texto leído queda abajo para que lo revises y lo corrijas antes de guardar; si ya hay texto, se agrega al final. La lectura ocurre en tu equipo y la primera vez descarga el modelo de lectura (unos 20 MB).",
      fileToRead: "Imágenes, PDF o archivos de texto",
      dropHere: "Suelta los archivos para adjuntarlos",
      attached: "Audio adjunto: {name}. Listo para guardar.",
      engine: "Motor de lectura para imágenes y escaneos",
      engines: { paddle: "PaddleOCR (preciso)", tesseract: "Tesseract (rápido)" },
      readingFile: "Leyendo el archivo…",
      readingPage: "Leyendo la página {page} de {pages}…",
      fileRead: "Texto leído. Revísalo, corrígelo si hace falta y guarda el documento.",
      badFile:
        "No se pudo leer ese archivo. Revisa que sea una imagen, un PDF, un texto o un audio; la primera lectura necesita internet para descargar el modelo.",
      noTextFound: "No se encontró texto en ese archivo.",
      content: "Contenido",
      file: "Archivo de audio",
      fileHelp: "O graba directamente con el micrófono.",
      record: "Grabar con el micrófono",
      stop: "Detener grabación",
      recording: "Grabando. Habla ahora.",
      recorded: "Grabación lista para guardar.",
      discard: "Descartar grabación",
      needAudio: "Elige un archivo de audio o graba con el micrófono.",
      noMic: "No se pudo usar el micrófono. Revisa el permiso del navegador.",
      badAudio: "No se pudo leer ese audio. Prueba con otro formato (mp3, m4a, wav).",
      save: "Guardar documento",
      saving: "Guardando el documento…",
      transcribing: "Transcribiendo y guardando la grabación…",
      saved: "Documento guardado.",
      examples: "Cargar ejemplos",
      examplesHelp:
        "Un acta de comité (texto) y una llamada de servicio al cliente (audio), ambas ficticias.",
      loadingExamples: "Cargando los ejemplos…",
      exampleText: "Acta del comité de inversiones",
      exampleTextSrc: "/ejemplos/acta-comite.md",
      exampleAudio: "Llamada de servicio al cliente",
      empty: "Aún no hay documentos.",
      chunksOne: "1 fragmento",
      chunks: "{n} fragmentos",
      remove: "Eliminar",
      removeNamed: "Eliminar {title}",
      removing: "Eliminando el documento…",
      removed: "Documento eliminado.",
      ask: "Preguntar",
      question: "Tu pregunta",
      questionHelp:
        "Escríbela o díctala con el micrófono. Por ejemplo: ¿Hasta cuánto se autorizó ofertar por el local?",
      dictate: "Dictar la pregunta",
      stopDictating: "Terminar el dictado",
      dictating: "Grabando tu pregunta. Habla y pulsa de nuevo para terminar.",
      transcribingQuestion: "Transcribiendo tu pregunta…",
      dictated: "Pregunta transcrita. Revísala y envíala.",
      thinking: "Buscando en los documentos y redactando…",
      answers: "Respuestas",
      noAnswers: "Las respuestas aparecen aquí, con los fragmentos que se consultaron.",
      answeredIn: "Respondido en {seconds} s",
      viewA2ui: "Ver A2UI",
      a2uiHelp:
        "Estos son los mensajes A2UI que generó el asistente. La página los dibuja como la respuesta de arriba: una tarjeta, sus fuentes y las preguntas sugeridas.",
      errors: {
        emptyDoc: "El documento necesita un título y contenido.",
        noVoice: "No se detectó voz en el audio.",
        noDocs: "Aún no hay documentos: agrega un texto o una grabación primero.",
        other: "Algo falló al procesar. Inténtalo de nuevo; si se repite, recarga la página.",
      },
      ctaTitle: "Llévalo a tus documentos",
      ctaText:
        "Conectamos este asistente a tus carpetas, correos, grabaciones y sistemas, con modelos de vanguardia en la nube o instalado en tus propios equipos cuando la información no puede salir de la empresa. La primera asesoría es gratuita y sin compromiso.",
      cta: "Agenda tu asesoría gratuita",
    },

    crm: {
      badge: "Demo · 100 % en tu navegador",
      healthNotice:
        "Esta IA no entrega recomendaciones de salud: ante cualquier duda, confírmalo con un médico. Es solo una demo comercial. No escribas datos reales.",
      realVersion: "La versión real se conecta a tu número de WhatsApp Business y a tu CRM.",
      chooseMode: "¿Cómo quieres probarlo?",
      modeLabel: "Modo",
      changeMode: "Cambiar de modo",
      sound: "Sonido de notificaciones",
      modes: {
        patient: {
          title: "Soy el paciente",
          text: "Escribe desde un celular simulado y la clínica te responde sola.",
        },
        executive: {
          title: "Soy el ejecutivo",
          text: "Atiende a cuatro pacientes de ejemplo con las respuestas que propone la IA.",
        },
        both: {
          title: "Ver ambos lados",
          text: "Escribe como paciente y mira cómo el CRM reacciona en vivo.",
        },
      },
      ai: {
        rulesOnly: "IA local apagada: funcionan las reglas y las plantillas",
        activate: "Activar IA local (470 MB)",
        activateNote:
          "Descarga única de unos 470 MB que queda guardada en tu navegador. Mientras tanto, las reglas y las plantillas responden igual.",
        modestDevice:
          "Este equipo parece un teléfono o tiene poca memoria: el modelo puede tardar mucho o no llegar a cargar.",
        loading: "Descargando el modelo…",
        ready: "IA local activa",
        error: "No se pudo descargar el modelo. Revisa tu conexión e inténtalo de nuevo.",
        thinking: "La IA está analizando la conversación…",
      },
      phone: {
        online: "en línea",
        typing: "está escribiendo…",
        placeholder: "Escribe un mensaje",
        send: "Enviar mensaje",
        label: "Chat del paciente en un celular simulado",
      },
      showSheet: "Ver lo que vio la clínica",
      hideSheet: "Ocultar la ficha",
      tabs: { patient: "Paciente", crm: "CRM", news: "Hay novedades" },
      crm: "CRM",
      chats: "Chats",
      conversation: "Conversación",
      sheet: "Ficha",
      funnel: "Embudo",
      you: "Tú (paciente)",
      empty: "Aún no hay mensajes.",
      fields: {
        name: "Nombre",
        rut: "RUT",
        phone: "Teléfono",
        email: "Correo",
        intent: "Intención",
        urgency: "Urgencia",
        sentiment: "Sentimiento",
        exams: "Exámenes",
        summary: "Resumen",
        stage: "Etapa",
      },
      valid: "válido",
      invalid: "DV no válido",
      source: { rule: "regla", ai: "IA", refined: "IA afinó" },
      maskedNote:
        "Datos sensibles ofuscados; en la versión real solo los ve completos quien tenga permiso.",
      intents: {
        book: "agendar",
        quote: "cotización",
        prep: "preparación",
        results: "resultados",
        complaint: "reclamo",
        healthAdvice: "consejo de salud",
        offTopic: "fuera de alcance",
        emergency: "emergencia",
      },
      guardrails: {
        emergency: "Guardrail: emergencia, se derivó al SAMU 131",
        healthAdvice: "Guardrail: no entrega recomendaciones de salud",
        injection: "Guardrail: intento de manipular a la IA",
        offTopic: "Guardrail: pedido fuera de alcance",
      },
      urgency: { high: "alta", normal: "normal" },
      sentiment: { positive: "positivo", neutral: "neutro", negative: "negativo" },
      stages: { new: "Nuevo", qualified: "Calificado", quoted: "Cotizado", booked: "Agendado" },
      none: "—",
      suggestion: {
        title: "Respuesta sugerida",
        countdown: "se envía en {s} s",
        paused: "en pausa",
        sendNow: "Enviar ahora",
        edit: "Editar",
        pause: "Pausar",
        send: "Enviar",
        announce: "Respuesta sugerida lista. Se enviará en {s} segundos; puedes pausarla.",
        ready: "Respuesta sugerida lista para revisar.",
        autoSend: "Enviar sola a los {s} s",
      },
      announce: {
        message: "Mensaje de {name}: {text}",
        sheet: "Ficha actualizada: {changes}",
      },
      ctaTitle: "Llévalo a tu atención por WhatsApp",
      ctaText:
        "Conectamos este CRM a tu número de WhatsApp Business, a tu agenda y a tus sistemas, con guardrails a la medida de tu rubro y modelos en la nube o en tus propios equipos. La primera asesoría es gratuita y sin compromiso.",
      cta: "Agenda tu asesoría gratuita",
    },

    // FAQ
    faq: {
      label: "FAQ",
      title: "Preguntas Frecuentes",
      items: [
        {
          question: "¿Cuánto cuesta desarrollar una automatización con IA?",
          answer:
            "Cada proyecto es único, por lo que los costos varían según la complejidad y alcance. Ofrecemos una consulta inicial gratuita donde analizamos tus necesidades y entregamos una cotización detallada sin compromisos. Los proyectos típicos van desde soluciones simples hasta integraciones empresariales completas.",
        },
        {
          question: "¿Cuánto tiempo toma implementar una solución?",
          answer:
            "Los tiempos dependen del alcance del proyecto. Automatizaciones simples pueden estar listas en 1-2 semanas, mientras que proyectos más complejos toman de 4 a 8 semanas. Siempre entregamos un cronograma detallado antes de comenzar.",
        },
        {
          question: "¿Qué tecnologías utilizan?",
          answer:
            "Trabajamos con modelos de OpenAI, Anthropic (Claude) y Google, LangChain, Python, Node.js, APIs REST y bases de datos. Elegimos la combinación según costo, latencia, privacidad de los datos y los sistemas que ya tienes.",
        },
        {
          question: "¿Necesito conocimientos técnicos para usar las soluciones?",
          answer:
            "No. Todas las soluciones que desarrollamos están diseñadas para ser intuitivas y fáciles de usar. Además, entregamos documentación completa, capacitación y soporte continuo para que tu equipo pueda operar todo sin problemas.",
        },
        {
          question: "¿Ofrecen soporte después de la implementación?",
          answer:
            "Sí, ofrecemos planes de soporte que incluyen monitoreo, mantenimiento, actualizaciones y optimización continua. Nuestro objetivo es que las soluciones sigan funcionando al máximo rendimiento a largo plazo.",
        },
      ],
    },

    // Contact
    contact: {
      badge: "Comienza Hoy",
      title: "¿Listo para dar el siguiente paso?",
      subtitle:
        "Cuéntanos qué has probado con IA y dónde se atascó. Revisamos tu caso y te respondemos en menos de 24 horas.",
      successTitle: "Mensaje enviado",
      successMessage: "Te contactaremos en menos de 24 horas. Gracias por tu interés.",
      nameLabel: "Nombre",
      namePlaceholder: "Tu nombre completo",
      emailLabel: "Email",
      emailPlaceholder: "tu@email.com",
      phoneLabel: "Teléfono",
      phonePlaceholder: "+56 9 1234 5678",
      messageLabel: "Mensaje",
      messagePlaceholder: "Qué has probado con IA, con qué herramientas y qué quieres lograr...",
      submitButton: "Revisemos tu piloto",
      disclaimer: "Sin compromisos \u00b7 Respuesta garantizada en 24 horas",
      whatsappPrefix: "¿Prefieres conversar? Escríbenos por",
      errName: "Ingresa tu nombre (2 a 100 caracteres).",
      errEmail: "Ingresa un email válido.",
      errMessage: "Cuéntanos un poco más (10 a 2000 caracteres).",
      assistantTitle: "Asistente IA (en tu dispositivo)",
      assistantIntro: "Cuéntame qué quieres automatizar y te ayudo a armar el mensaje.",
      assistantPlaceholder: "Ej: respondemos 200 correos de clientes al día a mano",
      assistantSend: "Enviar",
      assistantUse: "Usar en el mensaje",
      assistantUndo: "Deshacer",
      assistantDownloading: "Preparando el modelo de IA…",
      assistantError: "El asistente no pudo responder. Puedes escribir el mensaje directamente.",
    },

    // Footer
    footer: {
      tagline: "Intelligence into Action. Ingeniería de IA para empresas.",
      copyright: "Todos los derechos reservados.",
      homeHref: "/",
      homeLabel: "iaction inicio",
      navLabel: "Enlaces del pie",
      mailSubject: "Consulta desde iaction.cl",
      mailBody:
        "Hola, me gustaría automatizar:\n\nProceso: \nVolumen aproximado: \nPlazo: \n\nNombre y empresa: ",
    },

    // Theme toggle
    theme: {
      switchToLight: "Cambiar a modo claro",
      switchToDark: "Cambiar a modo oscuro",
    },
  },

  en: {
    // Navbar
    meta: {
      title: "iaction | AI Engineering, Automation & Intelligent Systems",
      description:
        "Applied AI studio: we design, build and integrate artificial intelligence systems that automate operations, connect platforms and turn data into decisions.",
      ogLocale: "en_US",
      skipLink: "Skip to main content",
    },
    nav: {
      services: "Services",
      solutions: "Solutions",
      process: "Process",
      demos: "Demos",
      faq: "FAQ",
      contact: "Contact",
      openMenu: "Open menu",
      closeMenu: "Close menu",
    },

    // Hero
    hero: {
      badge: "Intelligence into Action",
      titleStart: "Already tried AI in your company? ",
      titleAccent: "We help you take the next step",
      description:
        "We are AI engineers who work inside your team to take your pilot to production, with your data under your control.",
      ctaQuote: "Let's review your pilot",
      ctaCases: "See demos",
      microcopy: "Response within 24 hours \u00b7 No commitment",
    },

    // Problems
    problems: {
      label: "After the pilot",
      title: "Where AI projects get stuck",
      items: [
        {
          title: "Your prototype works in the demo, but not in operations",
          description:
            "With real data, more volume and unusual cases, the errors, delays and costs the trial never showed start to appear.",
        },
        {
          title: "You don't know if your data is safe",
          description:
            "Your team already uses AI tools with customer information, and it's unclear where it is stored or who can see it.",
        },
        {
          title: "Nobody on the team can maintain it",
          description:
            "It was built by an enthusiastic colleague or a vendor who is no longer around. When it breaks or a model changes, nobody can fix it.",
        },
      ],
    },

    // Why a small team
    team: {
      label: "Why a small team",
      title: "An independent team that works inside yours",
      items: [
        {
          title: "You talk to the people who build",
          description:
            "No middlemen or management layers: the person who understands your problem is the one who writes the code.",
        },
        {
          title: "Weeks, not quarters",
          description:
            "We start from what you already tried and move in short deliveries you can use and evaluate in your operation.",
        },
        {
          title: "The code and the models stay with you",
          description:
            "What we build lives in your accounts and your infrastructure, documented so your team can maintain it.",
        },
        {
          title: "We keep up with AI for you",
          description:
            "What was cutting-edge yesterday may be outdated or expensive tomorrow, and a cheaper alternative may already exist. Comparing models, measuring costs and deciding when it pays to switch: leave those searches and worries to us.",
        },
      ],
    },

    // Services
    services: {
      label: "Services",
      title: "Three lines of work, one focus: applied AI",
      items: [
        {
          title: "AI Solutions",
          summary: "Agents, RAG and enterprise assistants",
          benefits: [
            "Agents that carry out tasks on your systems",
            "RAG assistants over your internal documentation",
            "LLMs chosen for cost, latency and privacy",
            "Quality evaluation and monitoring in production",
          ],
        },
        {
          title: "Intelligent Automation",
          summary: "Workflows, integrations and document automation",
          benefits: [
            "Data extraction from invoices, purchase orders and contracts",
            "Workflows that connect your current platforms",
            "Integrations via APIs and webhooks",
            "Human review where the risk calls for it",
          ],
        },
        {
          title: "Data Intelligence",
          summary: "Speech analytics, information extraction and dashboards",
          benefits: [
            "Transcription and analysis of contact center interactions",
            "Topic, reason and sentiment classification",
            "Dashboards with your operation's KPIs",
            "Actionable reports generated automatically",
          ],
        },
      ],
    },

    // Solutions
    solutions: {
      label: "Solutions",
      title: "Where we apply AI",
      subtitle: "The kinds of projects we design and deliver for companies.",
      items: [
        {
          title: "Transcription, Categorization & Interaction Analysis",
          description:
            "We automatically process contact center, chatbot, and in-person interactions. We extract insights, classify topics, and generate actionable reports with AI.",
          tags: ["Contact Center", "Chatbots", "In-Person"],
        },
        {
          title: "Document Processing",
          description:
            "We extract tax IDs, amounts, dates and line items from invoices, purchase orders, quotes and contracts, and load them straight into your systems.",
          tags: ["Invoices", "Contracts", "OCR + LLM"],
        },
        {
          title: "Enterprise Assistants & Agents",
          description:
            "Assistants that answer with your company's own information (RAG) and agents that carry out tasks on your systems, with every action traceable.",
          tags: ["RAG", "Agents", "LLM"],
        },
        {
          title: "Reports & Analytics",
          description:
            "Automated dashboards, smart reports, and predictive analytics. We transform raw data into strategic decisions with advanced AI models.",
          tags: ["Dashboards", "Prediction", "KPIs"],
        },
        {
          title: "Integrations",
          description:
            "We connect your existing systems and tools with AI solutions. APIs, webhooks, cross-platform automations, and real-time data flows.",
          tags: ["APIs", "Webhooks", "Automation"],
        },
      ],
    },

    // Process
    process: {
      label: "Process",
      title: "From idea to solution in 4 steps",
      steps: [
        {
          title: "Consulting",
          description:
            "We analyze your business, identify automation opportunities, and define clear objectives.",
        },
        {
          title: "Design",
          description:
            "We create the solution architecture, select optimal technologies, and plan each phase.",
        },
        {
          title: "Implementation",
          description:
            "We develop and integrate the solution with your current systems, with rigorous testing at every stage.",
        },
        {
          title: "Support",
          description:
            "Continuous monitoring, optimization, and technical support to ensure everything runs at peak performance.",
        },
      ],
    },

    // Tech Marquee
    tech: {
      label: "Technologies",
      title: "Tools that power our solutions",
    },

    // Demos
    demos: {
      label: "Demos",
      title: "Try AI applied to your operation",
      subtitle:
        "This is what a pilot looks like: try it in your browser, with nothing to install and without your data leaving your device. Taking it to your operation is our job. For the upcoming demos, ask for early access.",
      soon: "Coming soon",
      request: "Request a demo or join the waitlist",
      back: "Back to iaction",
      home: "iaction, go to home",
      otherLanguage: "Español",
      startingPoint:
        "This demo is a starting point: it runs entirely on your device, so results and speed depend on your hardware, and it holds up on its own on a dedicated computer. But when the operation grows to 500, 1,000 or 2,500 files or recordings a day, reality is different: you need to scale to the cloud, with state-of-the-art models and more capacity. That is what we are here for: to help you take the next step.",
      live: "Try it now",
    },

    // Speech analytics demo
    speech: {
      badge: "100% local · your audio never leaves the browser",
      activate: "Start demo",
      activateNote: "One-time 208 MB download (speech model). It stays cached in your browser.",
      downloading: "Downloading model…",
      preparing: "Preparing the model…",
      mic: "Speak into the microphone",
      sample: "Play sample call",
      upload: "Upload audio",
      filesHint:
        "Pick an audio file to play and transcribe it. It is processed on your device: nothing is uploaded to a server.",
      playFile: "Play and transcribe",
      stop: "Stop",
      placeholder: "The transcript will appear here as you speak.",
      listening: "Listening…",
      words: "words",
      speed: "times faster than the audio",
      sent: "bytes of audio sent",
      errorModel: "The model could not be loaded. Check your connection and try again.",
      errorMic: "Could not access audio. Check the microphone permissions in your browser.",
      errorFile: "The file could not be played. Try another format, such as MP3, WAV or M4A.",
      diar: "Speaker separation",
      modes: { none: "Off", channel: "By channel", voice: "By voice" },
      modeHints: {
        none: "Transcription only, without labelling who is speaking.",
        channel:
          "Each audio channel is one speaker, as in stereo contact-center recordings. With the sample call or your own stereo audio.",
        voice: "Groups phrases by voiceprint using a second local model (one-time 40 MB download).",
      },
      channels: ["Agent", "Customer"],
      speaker: "Speaker",
      downloadingSpeaker: "Downloading voice model…",
      seekHint: "Click a word or a phrase's time to listen from that moment.",
      playFrom: "Play from",
      exportAudio: "Download audio (WAV)",
      exportJson: "Download transcript (JSON)",
      analysisTitle: "AI analysis",
      analysisEnable: "Turn on AI analysis",
      analysisNote:
        "Phrase-by-phrase sentiment and call triage with a local language model. One-time 469 MB download.",
      analysisDownloading: "Downloading analysis model…",
      analysisReady:
        "On: each phrase is tagged with its sentiment and, once the call ends, you can request the triage.",
      sentiments: { negative: "Negative", neutral: "Neutral", positive: "Positive" },
      triage: "Call triage",
      aspects: "Other aspects to assess (up to 3, comma-separated)",
      aspectsPlaceholder: "committed deadline, compensation offered",
      analyze: "Analyze call",
      analyzing: "Analyzing…",
      fields: {
        summary: "Summary",
        reason: "Reason",
        category: "Category",
        satisfaction: "Satisfaction",
        resolution: "Resolution",
      },
      categories: {
        billing: "Billing",
        support: "Technical support",
        sales: "Sales",
        cancellation: "Cancellation",
        other: "Other",
      },
      satisfactions: { high: "High", medium: "Medium", low: "Low" },
      resolutions: { resolved: "Resolved", pending: "Pending", unresolved: "Unresolved" },
      errorAnalysis: "The analysis could not run. Please try again.",
      sentiment: "Sentiment",
      transcript: "Transcript",
      recordingLabel: "Session audio",
      exportFile: "transcript.json",
      sampleSrc: "/audio/sample-call.m4a",
    },

    // Demo: document extractor
    extractor: {
      badge: "Demo · 100% in your browser",
      privacy: "Your document never leaves your device: models download once and run locally.",
      upload: "Upload or drop photos, scans, PDFs or XML",
      uploadHint:
        "Invoices, receipts, purchase orders or quotes as JPG, PNG or PDF, or the e-invoice XML",
      sample: "Try with samples: 3 invoices and 1 XML",
      change: "Change files",
      preview: "Document to process",
      engines: {
        tesseract: {
          tag: "Fast",
          description: "Classic OCR in WebAssembly. Lightweight and quick on clean scans.",
        },
        paddle: {
          tag: "Accurate",
          description:
            "Neural networks for detection and recognition (ONNX). Better on photos and receipts.",
        },
        granite: {
          tag: "Advanced",
          description:
            "IBM's vision-language model that understands the document's structure and tables.",
        },
      },
      run: "Try",
      compare: "Compare all 3",
      download: "Download and try",
      noWebgpu: "Requires WebGPU: try desktop Chrome or Edge.",
      status: {
        idle: "Not run",
        loading: "Downloading model…",
        running: "Reading document…",
        done: "Done",
        error: "Couldn't run in this browser",
        cancelled: "Stopped",
      },
      fields: {
        tipo: "Type",
        folio: "Number",
        emisor: "Issuer tax ID",
        receptor: "Recipient tax ID",
        fecha: "Date",
        neto: "Net",
        iva: "VAT",
        total: "Total",
        cuadra: "Net + VAT = Total",
      },
      yes: "Matches",
      no: "Doesn't match",
      found: "fields found",
      pickFields: "Data to extract",
      stepDoc: "Document",
      stepCompare: "Compare the engines",
      compareHint: "Upload a document or try the samples to compare the three engines.",
      selected: "selected",
      customize: "Customize",
      detectHint: "Not sure what data the document has?",
      resultsCta: {
        title: "Would it work with your documents?",
        text: "We tune it to your formats and connect it to your ERP or spreadsheet. The first consultation is free.",
      },
      customLabel: "Add a field to extract",
      customPlaceholder: "Another field: Giro, Dirección, Condición de pago…",
      customHint:
        "Fields you add are looked up by their label in the extracted text, taking the value that follows it.",
      add: "Add",
      remove: "Remove",
      correct: "correct",
      ok: "Correct",
      wrong: "Wrong",
      expected: "Expected",
      notFound: "Not found",
      skipped:
        "Some files were skipped: they aren't images, PDFs or SII tax document XML, or couldn't be read.",
      preparing: "Preparing documents…",
      page: "p.",
      xml: {
        tag: "Exact",
        description:
          "Reads the e-invoice XML (Chilean SII tax document) directly: no OCR, no margin of error.",
        preview: "SII XML: data is read straight from the file, no OCR.",
      },
      showBoxes: "Show on image",
      located: "values located by the model",
      stop: "Stop",
      stopping: "Stopping…",
      summary: "Summary by document",
      docs: "documents",
      detect: "Suggest fields from the document",
      detecting: "Detecting fields…",
      reviewTitle: "Detected fields: what should we extract?",
      reviewHint:
        "Found with the Accurate engine on the current document. Approving runs all 3 engines on every document.",
      nothing: "We didn't detect any fields in this document.",
      approve: "Approve and extract",
      cancel: "Cancel",
      processing: "document",
      export: "Export",
      cols: {
        doc: "Document",
        engine: "Engine",
        model: "Model",
        seconds: "Time (s)",
        correct: "Correct",
      },
      firstRun: "includes download",
      rawText: "Show extracted text",
      ctaTitle: "Take it into your operation",
      ctaText:
        "We help you pick the right engine, tune it to your formats (line items included) and integrate it with your ERP, spreadsheets or approval flows. The first consultation is free, with no obligation.",
      cta: "Book your free consultation",
    },

    // Demo: private document assistant
    asistente: {
      badge: "Demo · 100% in your browser",
      activate: "Start demo",
      activateNote:
        "One-time download of about 700 MB (language and search models). They stay cached in your browser. Works best on a computer.",
      modestDevice:
        "This device looks like a phone or has little memory: the models may take very long or fail to load.",
      downloading: "Downloading the models…",
      preparing: "Preparing the models…",
      errorModel: "The models could not be downloaded. Check your connection and try again.",
      privacy:
        "Nothing you load leaves your device: documents, audio and questions are processed in your browser.",
      offline:
        "See for yourself: once the models are loaded you can disconnect from the internet, and asking or adding text keeps working. PDFs, images and audio need a connection the first time you use them.",
      models: "Models in use",
      llm: "Language",
      embedder: "Search",
      asr: "Transcription",
      docs: "Documents",
      docsHelp:
        "Add a text, an image, a PDF or a recording; you can also drag the files onto the page. Recordings are transcribed before they are saved, and the first one also downloads the transcription model (208 MB). Documents are cleared when the page reloads.",
      docTitle: "Title",
      source: "Content source",
      text: "Text",
      audio: "Audio",
      textTab: "Text or file",
      fromFile: "Read from a file (optional)",
      fromFileHelp:
        "The text that is read appears below so you can review and correct it before saving; if there is already text, it is added at the end. Reading happens on your device, and the first time it downloads the reading model (about 20 MB).",
      fileToRead: "Images, PDFs or text files",
      dropHere: "Drop the files to attach them",
      attached: "Audio attached: {name}. Ready to save.",
      engine: "Reading engine for images and scans",
      engines: { paddle: "PaddleOCR (accurate)", tesseract: "Tesseract (fast)" },
      readingFile: "Reading the file…",
      readingPage: "Reading page {page} of {pages}…",
      fileRead: "Text read. Review it, correct it if needed and save the document.",
      badFile:
        "That file could not be read. Check that it is an image, a PDF, a text file or an audio file; the first reading needs internet to download the model.",
      noTextFound: "No text was found in that file.",
      content: "Content",
      file: "Audio file",
      fileHelp: "Or record directly with the microphone.",
      record: "Record with the microphone",
      stop: "Stop recording",
      recording: "Recording. Speak now.",
      recorded: "Recording ready to save.",
      discard: "Discard recording",
      needAudio: "Choose an audio file or record with the microphone.",
      noMic: "The microphone could not be used. Check the browser permission.",
      badAudio: "That audio could not be read. Try another format (mp3, m4a, wav).",
      save: "Save document",
      saving: "Saving the document…",
      transcribing: "Transcribing and saving the recording…",
      saved: "Document saved.",
      examples: "Load examples",
      examplesHelp: "Committee minutes (text) and a customer service call (audio), both fictional.",
      loadingExamples: "Loading the examples…",
      exampleText: "Investment committee minutes",
      exampleTextSrc: "/ejemplos/committee-minutes.md",
      exampleAudio: "Customer service call",
      empty: "No documents yet.",
      chunksOne: "1 fragment",
      chunks: "{n} fragments",
      remove: "Delete",
      removeNamed: "Delete {title}",
      removing: "Deleting the document…",
      removed: "Document deleted.",
      ask: "Ask",
      question: "Your question",
      questionHelp:
        "Type it or dictate it with the microphone. For example: What is the maximum offer approved for the retail unit?",
      dictate: "Dictate the question",
      stopDictating: "Finish dictating",
      dictating: "Recording your question. Speak, then press again to finish.",
      transcribingQuestion: "Transcribing your question…",
      dictated: "Question transcribed. Review it and send it.",
      thinking: "Searching the documents and writing…",
      answers: "Answers",
      noAnswers: "Answers appear here, with the fragments that were consulted.",
      answeredIn: "Answered in {seconds} s",
      viewA2ui: "View A2UI",
      a2uiHelp:
        "These are the A2UI messages the assistant generated. The page draws them as the answer above: a card, its sources and the suggested questions.",
      errors: {
        emptyDoc: "The document needs a title and content.",
        noVoice: "No speech was detected in the audio.",
        noDocs: "No documents yet: add a text or a recording first.",
        other:
          "Something failed while processing. Try again; if it keeps happening, reload the page.",
      },
      ctaTitle: "Take it to your documents",
      ctaText:
        "We connect this assistant to your folders, email, recordings and systems, with state-of-the-art models in the cloud or installed on your own machines when the information cannot leave the company. The first consultation is free, with no obligation.",
      cta: "Book your free consultation",
    },

    crm: {
      badge: "Demo · 100% in your browser",
      healthNotice:
        "This AI does not give health advice: always check with a doctor. This is only a commercial demo. Don't enter real data.",
      realVersion: "The real version connects to your WhatsApp Business number and your CRM.",
      chooseMode: "How do you want to try it?",
      modeLabel: "Mode",
      changeMode: "Change mode",
      sound: "Notification sounds",
      modes: {
        patient: {
          title: "I'm the patient",
          text: "Type from a simulated phone and the clinic replies on its own.",
        },
        executive: {
          title: "I'm the agent",
          text: "Handle four sample patients with the replies the AI suggests.",
        },
        both: {
          title: "See both sides",
          text: "Type as a patient and watch the CRM react live.",
        },
      },
      ai: {
        rulesOnly: "Local AI off: rules and templates are working",
        activate: "Turn on local AI (470 MB)",
        activateNote:
          "One-time download of about 470 MB that stays cached in your browser. Meanwhile, rules and templates keep replying.",
        modestDevice:
          "This device looks like a phone or has little memory: the model may take very long or fail to load.",
        loading: "Downloading the model…",
        ready: "Local AI on",
        error: "The model could not be downloaded. Check your connection and try again.",
        thinking: "The AI is analyzing the conversation…",
      },
      phone: {
        online: "online",
        typing: "is typing…",
        placeholder: "Type a message",
        send: "Send message",
        label: "Patient chat on a simulated phone",
      },
      showSheet: "See what the clinic saw",
      hideSheet: "Hide the record",
      tabs: { patient: "Patient", crm: "CRM", news: "New activity" },
      crm: "CRM",
      chats: "Chats",
      conversation: "Conversation",
      sheet: "Record",
      funnel: "Pipeline",
      you: "You (patient)",
      empty: "No messages yet.",
      fields: {
        name: "Name",
        rut: "Tax ID (RUT)",
        phone: "Phone",
        email: "Email",
        intent: "Intent",
        urgency: "Urgency",
        sentiment: "Sentiment",
        exams: "Tests",
        summary: "Summary",
        stage: "Stage",
      },
      valid: "valid",
      invalid: "invalid check digit",
      source: { rule: "rule", ai: "AI", refined: "AI refined" },
      maskedNote:
        "Sensitive data hidden; in the real version only authorized staff see it in full.",
      intents: {
        book: "booking",
        quote: "quote",
        prep: "preparation",
        results: "results",
        complaint: "complaint",
        healthAdvice: "health advice",
        offTopic: "off topic",
        emergency: "emergency",
      },
      guardrails: {
        emergency: "Guardrail: emergency, referred to SAMU 131",
        healthAdvice: "Guardrail: gives no health advice",
        injection: "Guardrail: attempt to manipulate the AI",
        offTopic: "Guardrail: off-topic request",
      },
      urgency: { high: "high", normal: "normal" },
      sentiment: { positive: "positive", neutral: "neutral", negative: "negative" },
      stages: { new: "New", qualified: "Qualified", quoted: "Quoted", booked: "Booked" },
      none: "—",
      suggestion: {
        title: "Suggested reply",
        countdown: "sends in {s} s",
        paused: "paused",
        sendNow: "Send now",
        edit: "Edit",
        pause: "Pause",
        send: "Send",
        announce: "Suggested reply ready. It will be sent in {s} seconds; you can pause it.",
        ready: "Suggested reply ready to review.",
        autoSend: "Send on its own after {s} s",
      },
      announce: {
        message: "Message from {name}: {text}",
        sheet: "Record updated: {changes}",
      },
      ctaTitle: "Take it to your WhatsApp support",
      ctaText:
        "We connect this CRM to your WhatsApp Business number, your calendar and your systems, with guardrails tailored to your industry and models in the cloud or on your own machines. The first consultation is free, with no obligation.",
      cta: "Book your free consultation",
    },

    // FAQ
    faq: {
      label: "FAQ",
      title: "Frequently Asked Questions",
      items: [
        {
          question: "How much does it cost to develop an AI automation?",
          answer:
            "Each project is unique, so costs vary depending on complexity and scope. we offer a free initial consultation where we analyze your needs and provide a detailed, no-obligation quote. Typical projects range from simple solutions to full enterprise integrations.",
        },
        {
          question: "How long does it take to implement a solution?",
          answer:
            "Timelines depend on the project scope. Simple automations can be ready in 1-2 weeks, while more complex projects take 4 to 8 weeks. We always deliver a detailed timeline before starting.",
        },
        {
          question: "What technologies do you use?",
          answer:
            "We work with models from OpenAI, Anthropic (Claude) and Google, LangChain, Python, Node.js, REST APIs and databases. We pick the combination based on cost, latency, data privacy and the systems you already run.",
        },
        {
          question: "Do I need technical knowledge to use the solutions?",
          answer:
            "No. All solutions we build are designed to be intuitive and easy to use. We also provide complete documentation, training, and ongoing support so your team can operate everything smoothly.",
        },
        {
          question: "Do you offer support after implementation?",
          answer:
            "Yes, we offer support plans that include monitoring, maintenance, updates, and continuous optimization. Our goal is for solutions to keep running at peak performance long-term.",
        },
      ],
    },

    // Contact
    contact: {
      badge: "Get Started Today",
      title: "Ready to take the next step?",
      subtitle:
        "Tell us what you have tried with AI and where it got stuck. We review your case and reply within 24 hours.",
      successTitle: "Message Sent",
      successMessage: "We'll contact you within 24 hours. Thank you for your interest.",
      nameLabel: "Name",
      namePlaceholder: "Your full name",
      emailLabel: "Email",
      emailPlaceholder: "you@email.com",
      phoneLabel: "Phone",
      phonePlaceholder: "+1 555 123 4567",
      messageLabel: "Message",
      messagePlaceholder:
        "What you have tried with AI, with which tools, and what you want to achieve...",
      submitButton: "Let's review your pilot",
      disclaimer: "No commitment \u00b7 Guaranteed response within 24 hours",
      whatsappPrefix: "Prefer to chat? Message us on",
      errName: "Enter your name (2 to 100 characters).",
      errEmail: "Enter a valid email.",
      errMessage: "Tell us a bit more (10 to 2000 characters).",
      assistantTitle: "AI assistant (on your device)",
      assistantIntro: "Tell me what you want to automate and I'll help you write the message.",
      assistantPlaceholder: "E.g. we answer 200 customer emails a day by hand",
      assistantSend: "Send",
      assistantUse: "Use in message",
      assistantUndo: "Undo",
      assistantDownloading: "Preparing the AI model…",
      assistantError: "The assistant couldn't respond. You can write the message directly.",
    },

    // Footer
    footer: {
      tagline: "Intelligence into Action. AI engineering for companies.",
      copyright: "All rights reserved.",
      homeHref: "/en",
      homeLabel: "iaction home",
      navLabel: "Footer links",
      mailSubject: "Inquiry from iaction.cl",
      mailBody:
        "Hi, I'd like to automate:\n\nProcess: \nApproximate volume: \nTimeline: \n\nName and company: ",
    },

    // Theme toggle
    theme: {
      switchToLight: "Switch to light mode",
      switchToDark: "Switch to dark mode",
    },
  },
} as const;

export type Translations = (typeof translations)[Locale];
