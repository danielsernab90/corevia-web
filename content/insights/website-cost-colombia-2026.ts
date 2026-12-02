import type { InsightArticle } from "../../lib/insights/types.ts";

/**
 * First published article. Pricing rules (see docs/insights/PUBLISHING_ARTICLES.md):
 * - CoreVia's real starting price is stated ONLY through the approved copy.
 * - No invented market averages or statistics; cost drivers are explained
 *   qualitatively, and the comparison tables carry no prices.
 */
export const websiteCostColombia2026: InsightArticle = {
  id: "website-cost-colombia-2026",
  status: "published",
  featured: true,
  category: "webDevelopment",
  author: "corevia",
  publishedAt: "2026-12-01",
  updatedAt: "2026-12-01",
  related: ["business-processes-automate-ai-2026", "excel-vs-custom-software"],
  image: {
    src: "/images/insights/website-cost-colombia-2026/featured.webp",
    width: 1024,
    height: 576,
    ogSrc: "/images/insights/website-cost-colombia-2026/og.jpg",
    ogWidth: 1024,
    ogHeight: 576,
    ogType: "image/jpeg",
  },
  locales: {
    es: {
      slug: "cuanto-cuesta-una-pagina-web-en-colombia-2026",
      title: "¿Cuánto cuesta una página web en Colombia en 2026?",
      excerpt:
        "Descubre de qué depende el precio de una página web, qué tipos de sitio existen y cómo elegir la solución adecuada para tu negocio.",
      seoTitle: "¿Cuánto cuesta una página web en Colombia en 2026?",
      metaDescription:
        "Qué influye en el precio de una página web en Colombia: tipos de sitio, dominio, hosting, mantenimiento y cómo elegir. Desde $299.000 COP con CoreVia.",
      imageAlt:
        "Empresario sonriente revisando un sitio web en su portátil, en una oficina luminosa con vista a las montañas.",
      body: [
        {
          type: "p",
          text: "Si estás pensando en tener una página web para tu negocio, probablemente ya notaste algo: una cotización parece económica y otra es mucho más alta. No es que alguien se equivoque. **“Una página web” puede ser cosas muy distintas**, y el precio refleja el trabajo necesario para lograr cada una.",
        },
        {
          type: "p",
          text: "En esta guía no encontrarás un “precio promedio del mercado” inventado: los rangos genéricos suelen engañar porque comparan proyectos que no se parecen. Lo que sí te damos son criterios claros para entender una cotización y, al final, el punto de partida real de CoreVia Software.",
        },
        {
          type: "h2",
          id: "por-que-varian-los-precios",
          text: "Por qué los precios de una página web varían tanto",
        },
        {
          type: "p",
          text: "Dos propuestas pueden llamarse “página web” y no tener nada en común. Es como construir: no cuesta lo mismo adecuar un local pequeño que levantar un edificio con ascensores, bodega y sistema de seguridad. En una web ocurre algo parecido, y el costo cambia según:",
        },
        {
          type: "ul",
          items: [
            "Cuántas páginas y secciones necesitas.",
            "Cuánto diseño a la medida hay, frente a una estructura más estándar.",
            "Qué funciones debe cumplir: formularios, agendamiento, pagos, cuentas de usuario.",
            "Con qué otros sistemas debe conectarse: WhatsApp, un CRM, inventario o facturación.",
            "Quién redacta los textos y prepara las imágenes.",
            "Cuánto se espera que el sitio crezca con el tiempo.",
          ],
        },
        {
          type: "p",
          text: "Por eso comparar cotizaciones solo por el valor final es arriesgado. Lo útil es comparar **qué incluye cada una**.",
        },
        {
          type: "h2",
          id: "landing-pages-y-sitios-basicos",
          text: "Landing pages y sitios web básicos para negocios",
        },
        {
          type: "p",
          text: "Una **landing page** es una sola página pensada para una acción concreta: que te escriban por WhatsApp, que agenden una cita o que dejen sus datos. Un **sitio web básico** suma unas pocas secciones, como inicio, servicios, quiénes somos y contacto.",
        },
        {
          type: "p",
          text: "Es una buena opción para negocios que están empezando, profesionales independientes o campañas puntuales. En este nivel suele incluirse:",
        },
        {
          type: "ul",
          items: [
            "Un diseño que se ve bien en celulares, desde donde entra buena parte de los visitantes.",
            "Textos claros sobre lo que ofreces y un botón visible para contactarte.",
            "Un formulario o un enlace directo a WhatsApp.",
            "Una configuración básica para que los buscadores puedan leer tu sitio.",
          ],
        },
        {
          type: "p",
          text: "Aquí lo que más mueve el precio es el nivel de personalización del diseño y la cantidad de secciones. Si tu necesidad es presentar tu negocio y recibir mensajes, probablemente no necesites más.",
        },
        {
          type: "h2",
          id: "sitios-corporativos",
          text: "Sitios web corporativos profesionales",
        },
        {
          type: "p",
          text: "Cuando la empresa ya tiene varios servicios, un equipo, un portafolio o clientes que la revisan antes de decidir, el sitio pasa a ser una herramienta comercial más completa. Un **sitio corporativo** suele incluir:",
        },
        {
          type: "ul",
          items: [
            "Varias páginas de servicios, cada una con su propio mensaje.",
            "Portafolio o casos de éxito.",
            "Un blog o centro de recursos para atraer visitas desde buscadores.",
            "Más de un idioma, si atiendes clientes en otros países.",
            "Formularios más completos y conexión con herramientas de gestión de clientes.",
          ],
        },
        {
          type: "p",
          text: "El costo sube por el volumen de contenido, la planeación de la estructura y el diseño a la medida de tu marca. También gana valor pensar en el posicionamiento en buscadores (SEO) desde el inicio, en lugar de intentar arreglarlo después.",
        },
        {
          type: "h2",
          id: "tiendas-en-linea",
          text: "Tiendas en línea (e-commerce)",
        },
        {
          type: "p",
          text: "Vender por internet agrega piezas que un sitio informativo no necesita: catálogo de productos, carrito de compras, pasarela de pagos, manejo de inventario, costos de envío y notificaciones de pedidos.",
        },
        {
          type: "ul",
          items: [
            "**Pasarela de pagos:** conectar medios de pago como Wompi, PayU o ePayco implica configuración, pruebas y cuentas comerciales propias de cada proveedor.",
            "**Catálogo e inventario:** cargar productos, variantes, precios y existencias.",
            "**Envíos:** tarifas por zona, transportadoras y seguimiento de pedidos.",
            "**Aspectos legales y tributarios:** si vendes en línea, conviene revisar con tu contador las obligaciones de facturación electrónica y, con un asesor legal, las políticas de tratamiento de datos personales (Ley 1581 de 2012) y de devoluciones.",
          ],
        },
        {
          type: "p",
          text: "Cada pieza suma trabajo de desarrollo y de pruebas, porque un error en un pago o en un pedido tiene consecuencias reales. Por eso una tienda en línea no se cotiza como un sitio informativo.",
        },
        {
          type: "h2",
          id: "aplicaciones-y-software-a-medida",
          text: "Aplicaciones web y software a medida",
        },
        {
          type: "p",
          text: "Hay necesidades que una página, por completa que sea, no resuelve: un sistema para administrar reservas, un panel con indicadores en tiempo real, un portal donde tus clientes consulten su información o una herramienta que reemplace hojas de cálculo y tareas manuales.",
        },
        {
          type: "p",
          text: "Eso ya es **software a medida**: se diseña desde cero alrededor de cómo opera tu negocio. Normalmente incluye cuentas de usuario y permisos, bases de datos, reglas de negocio propias, integraciones y, con frecuencia, automatizaciones o inteligencia artificial.",
        },
        {
          type: "p",
          text: "Es la categoría con más variación de alcance, porque cada proyecto es distinto. Por eso se trabaja por etapas, empezando por entender el proceso. Puedes ver ejemplos reales en nuestro [portafolio](/work) y conocer lo que hacemos en la página de [servicios](/services).",
        },
        {
          type: "h2",
          id: "dominio-hosting-y-mantenimiento",
          text: "Dominio, hosting y mantenimiento: los costos que no se ven",
        },
        {
          type: "p",
          text: "Además del desarrollo, una página web tiene costos continuos que conviene conocer desde el principio para que no te sorprendan:",
        },
        {
          type: "ul",
          items: [
            "**Dominio:** la dirección de tu sitio (por ejemplo, tuempresa.com o tuempresa.com.co). Se registra y se renueva periódicamente.",
            "**Hosting o alojamiento:** el servicio que mantiene tu sitio disponible en internet. Su costo depende del tipo de proyecto y del tráfico esperado.",
            "**Certificado de seguridad (SSL):** el candado que muestra el navegador. Muchos proveedores lo incluyen, pero conviene confirmarlo.",
            "**Correo corporativo:** direcciones como contacto@tuempresa.com, normalmente con un servicio aparte.",
            "**Mantenimiento:** actualizaciones, copias de seguridad, correcciones y cambios de contenido.",
          ],
        },
        {
          type: "p",
          text: "Pregunta siempre quién será el titular del dominio (debería ser tu empresa), qué incluye el mantenimiento y qué pasa si más adelante quieres cambiar de proveedor. Un sitio sin cuidado envejece rápido: se vuelve lento, vulnerable o desactualizado.",
        },
        {
          type: "h2",
          id: "factores-que-influyen-en-el-costo",
          text: "Qué factores influyen en el costo de desarrollo",
        },
        {
          type: "p",
          text: "Más allá del tipo de sitio, estos son los factores que más pesan en una cotización:",
        },
        {
          type: "table",
          caption: "Factores que influyen en el costo de desarrollo de una página web",
          columns: ["Factor", "Por qué cambia el costo"],
          rows: [
            [
              "Alcance",
              "Más páginas, secciones y funciones significan más horas de diseño, desarrollo y pruebas.",
            ],
            [
              "Diseño",
              "Un diseño a la medida de tu marca exige más trabajo que una estructura estándar.",
            ],
            [
              "Funcionalidades",
              "Formularios, agendamiento, pagos, cuentas de usuario o paneles de administración se desarrollan y se prueban por separado.",
            ],
            [
              "Integraciones",
              "Conectar con WhatsApp, un CRM, facturación o inventario depende de cada herramienta y de su documentación.",
            ],
            [
              "Contenido",
              "Redacción, fotografía, traducción y carga de contenido pueden ser parte del proyecto o venir listos de tu lado.",
            ],
            [
              "Idiomas",
              "Un sitio bilingüe requiere contenido y revisión en cada idioma.",
            ],
            [
              "Posicionamiento (SEO)",
              "Una estructura, una velocidad y unos datos técnicos bien hechos desde el inicio ahorran correcciones después.",
            ],
            [
              "Soporte posterior",
              "El mantenimiento, la capacitación y las mejoras continuas se acuerdan aparte.",
            ],
          ],
        },
        {
          type: "h2",
          id: "como-elegir-la-solucion-adecuada",
          text: "Cómo elegir la solución adecuada para tu negocio",
        },
        {
          type: "p",
          text: "Antes de pedir cotizaciones, responde estas preguntas. Te ayudarán a recibir propuestas comparables y a no pagar por lo que no necesitas:",
        },
        {
          type: "ol",
          items: [
            "**¿Cuál es el objetivo principal?** Recibir mensajes, vender productos, generar confianza, atender clientes o automatizar un proceso.",
            "**¿Quién lo va a usar?** Clientes nuevos, clientes actuales o tu equipo interno.",
            "**¿Qué debe poder hacer el sitio desde el primer día?** Y qué puede esperar a una segunda etapa.",
            "**¿Con qué herramientas ya trabajas?** WhatsApp, hojas de cálculo, un sistema de facturación.",
            "**¿Quién mantendrá el contenido?** Tú, tu equipo o el proveedor.",
            "**¿Qué presupuesto tienes?** Decirlo con honestidad ayuda a proponer un alcance realista.",
          ],
        },
        {
          type: "table",
          caption: "Comparación orientativa de soluciones, sin precios",
          columns: ["Solución", "Ideal para", "Suele implicar"],
          rows: [
            [
              "Landing page",
              "Una acción concreta: contacto, cita o campaña",
              "Una sola página, diseño enfocado y formulario o WhatsApp",
            ],
            [
              "Sitio básico",
              "Presentar un negocio pequeño o a un profesional independiente",
              "Pocas secciones, diseño adaptable a celulares y contacto directo",
            ],
            [
              "Sitio corporativo",
              "Empresas con varios servicios, portafolio o más de un idioma",
              "Más páginas, estructura planificada, SEO y contenido a la medida",
            ],
            [
              "Tienda en línea",
              "Vender productos por internet",
              "Catálogo, carrito, pagos, inventario y envíos",
            ],
            [
              "Aplicación o software a medida",
              "Procesos propios que ninguna plantilla cubre",
              "Cuentas de usuario, base de datos, integraciones y reglas de negocio propias",
            ],
          ],
        },
        {
          type: "p",
          text: "Una regla práctica: empieza por lo mínimo que resuelve tu objetivo y deja la puerta abierta para crecer. Una web bien planteada hoy puede ampliarse mañana sin empezar de cero.",
        },
        {
          type: "h2",
          id: "precio-inicial-de-corevia",
          text: "Cuánto cuesta una página web con CoreVia Software",
        },
        {
          type: "p",
          text: "Todo lo anterior es orientativo y no representa precios de mercado. Lo que sigue sí es información propia de CoreVia Software:",
        },
        {
          type: "callout",
          variant: "price",
          title: "Punto de partida de CoreVia Software",
          paragraphs: [
            "En CoreVia Software desarrollamos páginas web profesionales desde $299.000 COP, adaptadas a las necesidades y objetivos de cada negocio.",
            "El valor final depende del diseño, las funcionalidades, las integraciones y el alcance del proyecto.",
            "Cada empresa es diferente. Por eso, ofrecemos cotizaciones personalizadas que nos permiten encontrar una solución acorde con tus necesidades y presupuesto.",
          ],
        },
        {
          type: "p",
          text: "Ese valor es un punto de partida: no significa que cada sitio incluya todas las funciones que mencionamos en esta guía. Elementos como una tienda en línea, pagos, integraciones o un sistema a medida se evalúan según el alcance y se detallan en la cotización.",
        },
      ],
      faq: [
        {
          question: "¿Cuánto cuesta una página web en Colombia?",
          answer:
            "No existe un precio único, porque depende del tipo de sitio, el diseño, las funcionalidades y las integraciones. En CoreVia Software desarrollamos páginas web profesionales desde $299.000 COP; el valor final se define según el alcance de cada proyecto.",
        },
        {
          question: "¿Puedo tener una página web sencilla si estoy empezando?",
          answer:
            "Sí. Una landing page o un sitio básico bien hecho suele ser suficiente para presentar tu negocio y recibir contactos. Lo importante es definir qué necesitas hoy y dejar abierta la posibilidad de ampliarlo más adelante.",
        },
        {
          question: "¿Dominio y hosting están incluidos en el precio?",
          answer:
            "Depende del proyecto. Son costos recurrentes que conviene definir desde el inicio, así que en la cotización se aclara qué está incluido y qué se contrata por separado.",
        },
        {
          question: "¿Por qué dos cotizaciones para una “misma” página pueden ser tan distintas?",
          answer:
            "Casi siempre por el alcance: cantidad de páginas, nivel de diseño, funciones, integraciones, contenido y soporte posterior. Pide que cada propuesta detalle qué incluye para poder compararlas de verdad.",
        },
        {
          question: "¿Necesito una página web o un software a medida?",
          answer:
            "Si tu objetivo es presentar tu negocio, generar confianza o recibir contactos, una página web suele bastar. Si necesitas gestionar procesos, clientes, reservas o información interna, probablemente te convenga un sistema a medida. Puedes conocer ambos caminos en nuestros [servicios](/services).",
        },
        {
          question: "¿Cómo empiezo?",
          answer:
            "Agenda una [consulta gratuita](/book-consultation): hablamos de tus objetivos, revisamos qué necesitas y te proponemos un alcance con una cotización personalizada.",
        },
      ],
    },
    en: {
      slug: "how-much-does-a-website-cost-in-colombia-2026",
      title: "How Much Does a Website Cost in Colombia in 2026?",
      excerpt:
        "Discover what drives the price of a website, which types of sites exist and how to choose the right solution for your business.",
      seoTitle: "How Much Does a Website Cost in Colombia in 2026?",
      metaDescription:
        "What shapes the price of a website in Colombia: site types, domain, hosting, maintenance and how to choose. CoreVia builds websites from COP 299,000.",
      imageAlt:
        "Smiling business owner reviewing a website on a laptop in a bright office with a view of the mountains.",
      body: [
        {
          type: "p",
          text: "If you are thinking about getting a website for your business, you have probably noticed something: one quote looks affordable and another is far higher. Nobody is necessarily wrong. **“A website” can mean very different things**, and the price reflects the work needed to deliver each one.",
        },
        {
          type: "p",
          text: "You will not find an invented “market average price” in this guide: generic ranges tend to mislead because they compare projects that have little in common. What we can give you are clear criteria for reading a quote and, at the end, CoreVia Software’s actual starting point.",
        },
        {
          type: "h2",
          id: "why-website-prices-vary",
          text: "Why website prices vary so much",
        },
        {
          type: "p",
          text: "Two proposals can both be called “a website” and have nothing in common. It works like construction: fitting out a small shop does not cost the same as building a tower with elevators, storage and a security system. Websites behave the same way, and the cost changes with:",
        },
        {
          type: "ul",
          items: [
            "How many pages and sections you need.",
            "How much custom design is involved, compared with a more standard structure.",
            "What it has to do: forms, scheduling, payments, user accounts.",
            "Which other systems it must connect to: WhatsApp, a CRM, inventory or invoicing.",
            "Who writes the copy and prepares the images.",
            "How much the site is expected to grow over time.",
          ],
        },
        {
          type: "p",
          text: "That is why comparing quotes by the final number alone is risky. What helps is comparing **what each one includes**.",
        },
        {
          type: "h2",
          id: "landing-pages-and-basic-websites",
          text: "Landing pages and basic business websites",
        },
        {
          type: "p",
          text: "A **landing page** is a single page built for one specific action: getting people to message you on WhatsApp, book an appointment or leave their details. A **basic website** adds a few sections, such as home, services, about and contact.",
        },
        {
          type: "p",
          text: "It is a good fit for new businesses, independent professionals and one-off campaigns. At this level you can usually expect:",
        },
        {
          type: "ul",
          items: [
            "A design that looks right on phones, where a large share of visitors arrive.",
            "Clear copy about what you offer and a visible way to contact you.",
            "A form or a direct WhatsApp link.",
            "Basic setup so search engines can read your site.",
          ],
        },
        {
          type: "p",
          text: "What moves the price most here is how custom the design is and how many sections there are. If your goal is to present your business and receive messages, you may not need more.",
        },
        {
          type: "h2",
          id: "professional-corporate-websites",
          text: "Professional corporate websites",
        },
        {
          type: "p",
          text: "When a company has several services, a team, a portfolio or clients who research it before deciding, the website becomes a fuller sales tool. A **corporate website** typically includes:",
        },
        {
          type: "ul",
          items: [
            "Several service pages, each with its own message.",
            "A portfolio or case studies.",
            "A blog or resource center to attract visitors from search engines.",
            "More than one language, if you serve clients in other countries.",
            "More complete forms and a connection to customer-management tools.",
          ],
        },
        {
          type: "p",
          text: "The cost rises with the amount of content, the planning of the structure and a design tailored to your brand. Thinking about search engine optimization (SEO) from the start also pays off, rather than trying to fix it later.",
        },
        {
          type: "h2",
          id: "e-commerce-websites",
          text: "E-commerce websites",
        },
        {
          type: "p",
          text: "Selling online adds pieces that an informational site does not need: a product catalog, a shopping cart, a payment gateway, inventory management, shipping costs and order notifications.",
        },
        {
          type: "ul",
          items: [
            "**Payment gateway:** connecting payment methods such as Wompi, PayU or ePayco involves setup, testing and merchant accounts specific to each provider.",
            "**Catalog and inventory:** loading products, variants, prices and stock.",
            "**Shipping:** rates by zone, carriers and order tracking.",
            "**Legal and tax matters:** if you sell online, review electronic invoicing obligations with your accountant, and personal data processing and returns policies (Colombia’s Law 1581 of 2012) with a legal advisor.",
          ],
        },
        {
          type: "p",
          text: "Each piece adds development and testing work, because a mistake in a payment or an order has real consequences. That is why an online store is not quoted like an informational site.",
        },
        {
          type: "h2",
          id: "custom-web-applications-and-software",
          text: "Custom web applications and software",
        },
        {
          type: "p",
          text: "Some needs cannot be solved by a website, however complete: a system to manage bookings, a dashboard with live indicators, a portal where your clients check their information, or a tool that replaces spreadsheets and manual tasks.",
        },
        {
          type: "p",
          text: "That is **custom software**: designed from scratch around how your business operates. It usually includes user accounts and permissions, databases, business rules of its own, integrations and, often, automation or artificial intelligence.",
        },
        {
          type: "p",
          text: "This is the category with the widest variation in scope, because every project is different. That is why it is approached in stages, starting with understanding the process. You can see real examples in our [portfolio](/work) and learn what we do on the [services](/services) page.",
        },
        {
          type: "h2",
          id: "domain-hosting-and-maintenance",
          text: "Domain, hosting and maintenance: the costs you do not see",
        },
        {
          type: "p",
          text: "Beyond development, a website has ongoing costs worth knowing up front so they do not catch you by surprise:",
        },
        {
          type: "ul",
          items: [
            "**Domain:** your site’s address (for example, yourcompany.com or yourcompany.com.co). It is registered and renewed periodically.",
            "**Hosting:** the service that keeps your site available on the internet. Its cost depends on the type of project and the expected traffic.",
            "**Security certificate (SSL):** the padlock your browser shows. Many providers include it, but it is worth confirming.",
            "**Business email:** addresses like contact@yourcompany.com, usually through a separate service.",
            "**Maintenance:** updates, backups, fixes and content changes.",
          ],
        },
        {
          type: "p",
          text: "Always ask who will own the domain (it should be your company), what maintenance covers and what happens if you later want to change providers. A neglected site ages quickly: it becomes slow, vulnerable or out of date.",
        },
        {
          type: "h2",
          id: "factors-that-affect-development-cost",
          text: "Factors that affect development cost",
        },
        {
          type: "p",
          text: "Beyond the type of site, these are the factors that weigh most in a quote:",
        },
        {
          type: "table",
          caption: "Factors that affect the development cost of a website",
          columns: ["Factor", "Why the cost changes"],
          rows: [
            [
              "Scope",
              "More pages, sections and features mean more hours of design, development and testing.",
            ],
            [
              "Design",
              "A design tailored to your brand takes more work than a standard structure.",
            ],
            [
              "Features",
              "Forms, scheduling, payments, user accounts or admin panels are built and tested separately.",
            ],
            [
              "Integrations",
              "Connecting to WhatsApp, a CRM, invoicing or inventory depends on each tool and its documentation.",
            ],
            [
              "Content",
              "Copywriting, photography, translation and content loading can be part of the project or arrive ready from your side.",
            ],
            [
              "Languages",
              "A bilingual site needs content and review in each language.",
            ],
            [
              "Search visibility (SEO)",
              "Getting structure, speed and technical data right from the start saves corrections later.",
            ],
            [
              "Ongoing support",
              "Maintenance, training and continued improvements are agreed separately.",
            ],
          ],
        },
        {
          type: "h2",
          id: "how-to-choose-the-right-solution",
          text: "How to choose the right solution for your business",
        },
        {
          type: "p",
          text: "Before asking for quotes, answer these questions. They help you receive comparable proposals and avoid paying for what you do not need:",
        },
        {
          type: "ol",
          items: [
            "**What is the main goal?** Receiving messages, selling products, building trust, serving customers or automating a process.",
            "**Who will use it?** New clients, existing clients or your internal team.",
            "**What must the site do on day one?** And what can wait for a second stage.",
            "**Which tools do you already use?** WhatsApp, spreadsheets, an invoicing system.",
            "**Who will maintain the content?** You, your team or the provider.",
            "**What is your budget?** Being honest about it helps shape a realistic scope.",
          ],
        },
        {
          type: "table",
          caption: "Orientation guide to solution types, without prices",
          columns: ["Solution", "Best for", "Usually involves"],
          rows: [
            [
              "Landing page",
              "One specific action: contact, appointment or campaign",
              "A single page, focused design and a form or WhatsApp",
            ],
            [
              "Basic website",
              "Presenting a small business or an independent professional",
              "A few sections, mobile-friendly design and direct contact",
            ],
            [
              "Corporate website",
              "Companies with several services, a portfolio or more than one language",
              "More pages, planned structure, SEO and tailored content",
            ],
            [
              "Online store",
              "Selling products online",
              "Catalog, cart, payments, inventory and shipping",
            ],
            [
              "Custom application or software",
              "Processes of your own that no template covers",
              "User accounts, a database, integrations and business rules of your own",
            ],
          ],
        },
        {
          type: "p",
          text: "A practical rule: start with the minimum that solves your goal and leave room to grow. A well-planned site today can be extended tomorrow without starting over.",
        },
        {
          type: "h2",
          id: "corevia-starting-price",
          text: "What a website costs with CoreVia Software",
        },
        {
          type: "p",
          text: "Everything above is orientation, not market pricing. What follows is information from CoreVia Software itself:",
        },
        {
          type: "callout",
          variant: "price",
          title: "CoreVia Software starting point",
          paragraphs: [
            "At CoreVia Software, we develop professional websites starting at COP 299,000, tailored to the needs and goals of each business.",
            "The final price depends on the design, functionality, integrations and overall project scope.",
            "Every business is different. That is why we provide personalized quotes to help identify a solution that fits your needs and budget.",
          ],
        },
        {
          type: "p",
          text: "That figure is a starting point: it does not mean every website includes all the features mentioned in this guide. Elements such as an online store, payments, integrations or a custom system are assessed by scope and detailed in the quote.",
        },
      ],
      faq: [
        {
          question: "How much does a website cost in Colombia?",
          answer:
            "There is no single price, because it depends on the type of site, the design, the features and the integrations. At CoreVia Software we develop professional websites starting at COP 299,000; the final price is set by the scope of each project.",
        },
        {
          question: "Can I get a simple website if I am just starting out?",
          answer:
            "Yes. A well-made landing page or basic site is often enough to present your business and receive inquiries. The key is to define what you need today and keep the option to expand later.",
        },
        {
          question: "Are the domain and hosting included in the price?",
          answer:
            "It depends on the project. They are recurring costs worth defining from the start, so the quote clarifies what is included and what is contracted separately.",
        },
        {
          question: "Why can two quotes for the “same” website be so different?",
          answer:
            "Almost always because of scope: number of pages, level of design, features, integrations, content and ongoing support. Ask each proposal to spell out what it includes so you can compare them properly.",
        },
        {
          question: "Do I need a website or custom software?",
          answer:
            "If your goal is to present your business, build trust or receive inquiries, a website is usually enough. If you need to manage processes, clients, bookings or internal information, a custom system is probably a better fit. You can explore both paths in our [services](/services).",
        },
        {
          question: "How do I get started?",
          answer:
            "Book a [free consultation](/book-consultation): we talk through your goals, review what you need and propose a scope with a personalized quote.",
        },
      ],
    },
  },
};
