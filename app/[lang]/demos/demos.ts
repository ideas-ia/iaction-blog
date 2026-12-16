import { siteConfig } from "@/lib/site";

// Cada demo se publica en su subdominio: <slug>.iaction.cl (ver proxy.ts).
// El orden es el de las cards del inicio: primero las disponibles.
// "preview" describe la miniatura de la card (components/demo-preview.tsx) para lectores de pantalla.
export const demos = {
  extractor: {
    live: true,
    es: {
      title: "Extractor de datos de documentos",
      preview: "Un documento con campos resaltados se convierte en datos: RUT, fecha y monto.",
      description:
        "Sube fotos o escaneos de facturas, boletas u órdenes de compra y compara tres motores de OCR que corren en tu navegador para obtener RUT, montos, fechas o los datos que te sean útiles. Es solo el punto de partida: lo optimizamos para tus documentos y lo integramos a los sistemas de tu empresa.",
      message:
        "Hola, probé el Extractor de datos de documentos y me interesa una asesoría para aplicarlo en mi empresa. Procesamos [tipo y cantidad de documentos al mes] y queremos llevar los datos a [ERP, planilla u otro sistema].",
    },
    en: {
      title: "Document data extractor",
      preview: "A document with highlighted fields turns into data: tax ID, date and amount.",
      description:
        "Upload photos or scans of invoices, receipts or purchase orders and compare three OCR engines running in your browser to get tax IDs, amounts, dates or whatever data you need. It's just the starting point: we optimize it for your documents and integrate it with your company's systems.",
      message:
        "Hi, I tried the Document data extractor and I'd like a consultation to apply it in my company. We process [type and number of documents per month] and want to send the data to [ERP, spreadsheet or other system].",
    },
  },
  speech: {
    live: true,
    es: {
      title: "Speech analytics en vivo",
      preview:
        "Una onda de audio y tres frases transcritas, cada una con su hablante, su tiempo y su sentimiento.",
      description:
        "Transcripción en vivo, local en tu navegador, con análisis de IA generativa usando un micro modelo.",
      message:
        "Hola, quiero solicitar una demo (o unirme a la lista de espera) de Speech analytics en vivo. Me interesa la transcripción local en tiempo real con análisis de IA generativa.",
    },
    en: {
      title: "Live speech analytics",
      preview:
        "An audio waveform and three transcribed phrases, each with its speaker, time and sentiment.",
      description:
        "Live transcription, running locally in your browser, with generative AI analysis using a micro model.",
      message:
        "Hi, I'd like to request a demo (or join the waitlist) of Live speech analytics. I'm interested in real-time local transcription with generative AI analysis.",
    },
  },
  asistente: {
    live: true,
    es: {
      title: "Asistente privado de documentos",
      preview:
        "Una pregunta sobre documentos y grabaciones recibe una respuesta con las fuentes de donde salió.",
      description:
        "Carga documentos, PDF, fotos o grabaciones y pregunta en lenguaje natural: responde mostrando el fragmento de donde sacó cada dato. Todo corre en tu navegador, sin que nada salga de tu equipo.",
      message:
        "Hola, probé el Asistente privado de documentos y me interesa una asesoría para aplicarlo en mi empresa. Queremos consultar [tipo de documentos o grabaciones] y esa información [puede / no puede] salir de la empresa.",
    },
    en: {
      title: "Private document assistant",
      preview:
        "A question about documents and recordings gets an answer with the sources it came from.",
      description:
        "Load documents, PDFs, photos or recordings and ask in plain language: it answers showing the fragment each fact came from. Everything runs in your browser, and nothing leaves your device.",
      message:
        "Hi, I tried the Private document assistant and I'd like a consultation to apply it in my company. We want to query [type of documents or recordings] and that information [can / cannot] leave the company.",
    },
  },
  crm: {
    live: true,
    es: {
      title: "CRM de clínica con IA privada",
      preview:
        "Un chat de paciente se convierte en una ficha: etiqueta de intención, RUT oculto y etapa del embudo.",
      description:
        "Atiende por chat a los pacientes de una clínica y laboratorio ficticio: la IA clasifica cada conversación, oculta los datos sensibles, mueve el embudo y propone respuestas con guardrails, todo en tu navegador. No entrega recomendaciones de salud: es solo una demo comercial.",
      message:
        "Hola, probé el CRM de clínica con IA privada y me interesa una asesoría. Atendemos unas [cantidad] conversaciones de WhatsApp al mes y hoy usamos [CRM, planilla u otro sistema].",
    },
    en: {
      title: "Clinic CRM with private AI",
      preview:
        "A patient chat turns into a record: an intent tag, a hidden tax ID and a pipeline stage.",
      description:
        "Chat with the patients of a fictional clinic and testing lab: the AI classifies each conversation, hides sensitive data, moves the pipeline and suggests replies with guardrails, all in your browser. It gives no health advice: this is only a commercial demo.",
      message:
        "Hi, I tried the Clinic CRM with private AI and I'd like a consultation. We handle about [number] WhatsApp conversations a month and today we use [CRM, spreadsheet or other system].",
    },
  },
  reuniones: {
    es: {
      title: "Resumidor de reuniones",
      preview:
        "La transcripción de una reunión se convierte en una lista de acuerdos, cada uno con responsable y fecha.",
      description:
        "Pega la transcripción de una reunión y recibe los acuerdos, responsables y fechas comprometidas.",
      message:
        "Hola, quiero solicitar una demo (o unirme a la lista de espera) del Resumidor de reuniones. Me interesa obtener acuerdos, responsables y fechas a partir de transcripciones.",
    },
    en: {
      title: "Meeting summarizer",
      preview:
        "A meeting transcript turns into a list of agreements, each with an owner and a date.",
      description: "Paste a meeting transcript and get the agreements, owners and committed dates.",
      message:
        "Hi, I'd like to request a demo (or join the waitlist) of the Meeting summarizer. I'm interested in getting agreements, owners and dates from transcripts.",
    },
  },
} as const;

export type DemoSlug = keyof typeof demos;

// Origen del subdominio de una demo: https://extractor.iaction.cl
export const demoOrigin = (slug: string) => siteConfig.url.replace("://www.", `://${slug}.`);
