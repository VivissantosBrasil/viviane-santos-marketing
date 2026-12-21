/* Vivi, assistente virtual de Viviane Santos
   O avatar é só uma camada de apresentação: os estados acompanham eventos reais do chat.
   compact   → chat fechado (botão flutuante)
   welcome   → primeira saudação de cada conversa
   main      → chat aberto, sem solicitação em andamento
   thinking  → enquanto uma pergunta é processada
   success   → por alguns segundos após uma resposta concluída
   editorial → apresentação da assistente (case e seção "Sobre")

   Conexão com a IA: defina window.VIVI_API com o endereço do serviço (passo 3).
   Ele recebe POST {messages:[{role,content}]} e devolve {reply}.
   Sem endereço, a Vivi funciona em modo de demonstração com respostas prontas. */
(() => {
  const base = (document.currentScript && document.currentScript.src.replace(/[^/]*$/, '')) || 'assets/vivi/';
  const img = s => `${base}avatar-${s}.webp`;
  const API = window.VIVI_API || '';
  const SUCCESS_MS = 2500;

  // Textos por idioma: seguem o lang da página (pt-BR na raiz, en em /en/, es em /es/).
  const LANG = (document.documentElement.lang || 'pt').slice(0, 2).toLowerCase();
  const I18N = {
    pt: {
      welcome: 'Olá! Eu sou a Vivi, a assistente virtual da Viviane Santos. 👋\nPosso te contar sobre a trajetória dela, os cases de marketing e as áreas em que ela mais gera valor. Por onde quer começar?',
      chips: ['Quem é a Viviane?', 'Especialidades', 'Ver cases', 'Experiência com IA e chatbots', 'Como falar com ela'],
      // Respostas do modo de demonstração, tiradas da base de conhecimento.
      demo: [
        [/você é a viviane|vc é a viviane|^é a viviane\?/i, 'Não. Eu sou a Vivi, a assistente virtual da Viviane Santos. Respondo com base nas informações profissionais dela.'],
        [/quem|viviane\?|sobre ela/i, 'A Viviane Santos é líder de Marketing com mais de 17 anos de experiência em marketing, comunicação e produtos, com atuação no Brasil, na Bolívia e em projetos LATAM em multinacionais. Ela conecta estratégia, dados, tecnologia e pessoas para gerar crescimento de receita e melhores experiências para clientes.'],
        [/especialidade|faz|área/i, 'As especialidades dela são gestão estratégica de marketing, marketing regional LATAM, Growth e Performance, E-commerce omnichannel, Product Marketing, CRM e Customer Experience, Branding e geração de demanda B2B, além de transformação digital, dados e IA.'],
        [/case|portf/i, 'São doze cases no portfólio, de canais diretos e omnichannel a busca com IA, CRM, um chatbot de reservas no WhatsApp, growth para delivery, eventos B2B de saúde e marketing regional. Você pode ver todos em #portfolio e filtrar por área.'],
        [/ia\b|intelig|chatbot|bot|whats/i, 'Sim! Ela liderou experimentação em GEO e AIO para visibilidade de marca na busca com IA generativa, e uma POC de chatbot no WhatsApp para reservas e atendimento ao cliente (2022–2023), depois absorvida pela Digital Factory na França. E ela também me criou: eu sou um case dela de assistente virtual com IA.'],
        [/contat|falar|e-?mail|linkedin/i, 'Você pode falar com a Viviane pelo LinkedIn, linkedin.com/in/vivianesantossilva, ou pelo e-mail viviane_hurtado@hotmail.com. O currículo em PDF está na seção de contato do site.'],
        [/idioma|ingl|espanh|língua/i, 'Ela fala português (nativo), inglês e espanhol (fluentes).'],
        [/setor/i, 'Hospitalidade, varejo e delivery, eventos B2B de saúde, produtos digitais e serviços financeiros.'],
        [/oportunidade|vaga|busca|procura/i, 'Ela busca posições de liderança e gestão em Marketing, Growth, Digital, E-commerce, Performance, Produto, Branding, CRM e CX, com escopo Brasil ou LATAM.'],
      ],
      fallback: 'Ainda estou aprendendo a responder perguntas livres. Por enquanto, escolha um dos temas abaixo ou fale com a Viviane pelo LinkedIn.',
      error: 'Desculpe, não consegui responder agora. Tente de novo em instantes ou fale com a Viviane pelo LinkedIn.',
      fab: 'Conversar com a Vivi, assistente virtual', label: 'Fale com a Vivi', subtitle: 'Assistente virtual de Viviane Santos',
      close: 'Fechar conversa', chipsLabel: 'Sugestões de perguntas', placeholder: 'Escreva sua pergunta', inputLabel: 'Sua pergunta para a Vivi',
      send: 'Enviar', note: 'Sou uma IA e posso errar. Para assuntos importantes, fale com a Viviane pelo LinkedIn.',
      thinking: 'Vivi está pensando…', typing: 'Vivi está escrevendo',
    },
    en: {
      welcome: 'Hi! I’m Vivi, Viviane Santos’s virtual assistant. 👋\nI can tell you about her career, her marketing case studies and the areas where she adds the most value. Where would you like to start?',
      chips: ['Who is Viviane?', 'Areas of expertise', 'See case studies', 'Experience with AI and chatbots', 'How to reach her'],
      demo: [
        [/are you viviane/i, 'No. I’m Vivi, Viviane Santos’s virtual assistant. I answer based on her professional information.'],
        [/who|viviane\?|about her/i, 'Viviane Santos is a Marketing leader with more than 17 years of experience in marketing, communications and product, working in Brazil, Bolivia and on LATAM projects for multinational companies. She brings together strategy, data, technology and people to drive revenue growth and better customer experiences.'],
        [/expertise|speciali|skill|area/i, 'Her areas of expertise are strategic marketing management, LATAM regional marketing, Growth and Performance, omnichannel E-commerce, Product Marketing, CRM and Customer Experience, Branding and B2B demand generation, plus digital transformation, data and AI.'],
        [/case|portfolio/i, 'Her portfolio has twelve case studies, from direct channels and omnichannel to AI search, CRM, a WhatsApp booking chatbot, delivery growth, B2B healthcare events and regional marketing. You can see them all in #portfolio and filter by area.'],
        [/\bai\b|artificial|chatbot|bot|whats/i, 'Yes! She led GEO and AIO experimentation for brand visibility in generative AI search, and a WhatsApp chatbot POC for bookings and customer care (2022–2023), later taken over by the Digital Factory in France. She also created me: I’m one of her case studies, an AI virtual assistant.'],
        [/contact|reach|talk|e-?mail|linkedin/i, 'You can reach Viviane on LinkedIn, linkedin.com/in/vivianesantossilva, or by email at viviane_hurtado@hotmail.com. Her résumé (PDF) is in the contact section of the site.'],
        [/language|english|spanish|portuguese/i, 'She speaks Portuguese (native), English and Spanish (fluent).'],
        [/industr|sector/i, 'Hospitality, retail and delivery, B2B healthcare events, digital products and financial services.'],
        [/opportunit|role|position|looking/i, 'She is looking for leadership and management roles in Marketing, Growth, Digital, E-commerce, Performance, Product, Branding, CRM and CX, with a Brazil or LATAM scope.'],
      ],
      fallback: 'I’m still learning to answer open questions. For now, pick one of the topics below or reach Viviane on LinkedIn.',
      error: 'Sorry, I couldn’t answer right now. Please try again in a moment or reach Viviane on LinkedIn.',
      fab: 'Chat with Vivi, virtual assistant', label: 'Chat with Vivi', subtitle: 'Viviane Santos’s virtual assistant',
      close: 'Close chat', chipsLabel: 'Suggested questions', placeholder: 'Type your question', inputLabel: 'Your question for Vivi',
      send: 'Send', note: 'I’m an AI and can make mistakes. For important matters, reach Viviane on LinkedIn.',
      thinking: 'Vivi is thinking…', typing: 'Vivi is typing',
    },
    es: {
      welcome: '¡Hola! Soy Vivi, la asistente virtual de Viviane Santos. 👋\nPuedo contarte sobre su trayectoria, sus casos de marketing y las áreas en las que más valor aporta. ¿Por dónde quieres empezar?',
      chips: ['¿Quién es Viviane?', 'Especialidades', 'Ver casos', 'Experiencia con IA y chatbots', 'Cómo contactarla'],
      demo: [
        [/eres viviane|sos viviane/i, 'No. Soy Vivi, la asistente virtual de Viviane Santos. Respondo a partir de su información profesional.'],
        [/quién|quien|viviane\?|sobre ella/i, 'Viviane Santos es líder de Marketing con más de 17 años de experiencia en marketing, comunicación y productos, con trayectoria en Brasil, Bolivia y proyectos LATAM en multinacionales. Conecta estrategia, datos, tecnología y personas para generar crecimiento de ingresos y mejores experiencias para los clientes.'],
        [/especialidad|hace|área|area/i, 'Sus especialidades son gestión estratégica de marketing, marketing regional LATAM, Growth y Performance, E-commerce omnicanal, Product Marketing, CRM y Customer Experience, Branding y generación de demanda B2B, además de transformación digital, datos e IA.'],
        [/caso|portaf/i, 'Su portafolio tiene doce casos, desde canales directos y omnicanalidad hasta búsqueda con IA, CRM, un chatbot de reservas en WhatsApp, growth para delivery, eventos B2B de salud y marketing regional. Puedes verlos todos en #portfolio y filtrar por área.'],
        [/\bia\b|intelig|chatbot|bot|whats/i, '¡Sí! Lideró la experimentación en GEO y AIO para la visibilidad de marca en la búsqueda con IA generativa, y una POC de chatbot en WhatsApp para reservas y atención al cliente (2022–2023), luego absorbida por la Digital Factory en Francia. Y también me creó a mí: soy uno de sus casos, una asistente virtual con IA.'],
        [/contact|hablar|e-?mail|correo|linkedin/i, 'Puedes contactar a Viviane por LinkedIn, linkedin.com/in/vivianesantossilva, o por e-mail a viviane_hurtado@hotmail.com. Su currículum en PDF está en la sección de contacto del sitio.'],
        [/idioma|inglés|ingles|español|espanol|lengua/i, 'Habla portugués (nativo), inglés y español (fluidos).'],
        [/sector|industria/i, 'Hotelería, retail y delivery, eventos B2B de salud, productos digitales y servicios financieros.'],
        [/oportunidad|vacante|puesto|busca/i, 'Busca posiciones de liderazgo y gestión en Marketing, Growth, Digital, E-commerce, Performance, Producto, Branding, CRM y CX, con alcance Brasil o LATAM.'],
      ],
      fallback: 'Todavía estoy aprendiendo a responder preguntas abiertas. Por ahora, elige uno de los temas de abajo o contacta a Viviane por LinkedIn.',
      error: 'Lo siento, no pude responder ahora. Inténtalo de nuevo en unos instantes o contacta a Viviane por LinkedIn.',
      fab: 'Conversar con Vivi, asistente virtual', label: 'Habla con Vivi', subtitle: 'Asistente virtual de Viviane Santos',
      close: 'Cerrar conversación', chipsLabel: 'Sugerencias de preguntas', placeholder: 'Escribe tu pregunta', inputLabel: 'Tu pregunta para Vivi',
      send: 'Enviar', note: 'Soy una IA y puedo equivocarme. Para asuntos importantes, contacta a Viviane por LinkedIn.',
      thinking: 'Vivi está pensando…', typing: 'Vivi está escribiendo',
    },
  };
  const T = I18N[LANG] || I18N.pt;
  const WELCOME = T.welcome, CHIPS = T.chips, DEMO = T.demo, DEMO_FALLBACK = T.fallback;

  // ---------- interface ----------
  const el = (tag, attrs = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === 'text' ? (n.textContent = v) : n.setAttribute(k, v);
    kids.forEach(k => n.append(k));
    return n;
  };

  const fabImg = el('img', { src: img('compact'), alt: '' });
  const fab = el('button', { type: 'button', class: 'vivi-fab', 'aria-haspopup': 'dialog', 'aria-controls': 'vivi', 'aria-label': T.fab }, [
    el('span', { class: 'vivi-label', text: T.label }),
    el('span', { class: 'vivi-ring' }, [fabImg]),
  ]);

  const portraitA = el('img', { src: img('welcome'), alt: '' });
  const portraitB = el('img', { src: img('main'), alt: '', class: 'out' });
  const status = el('span', { class: 'vivi-status', 'aria-live': 'polite' });
  const closeBtn = el('button', { type: 'button', class: 'vivi-close', 'aria-label': T.close }, [el('i', { class: 'fa-solid fa-xmark', 'aria-hidden': 'true' })]);
  const log = el('div', { class: 'vivi-log', role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions' });
  const chips = el('div', { class: 'vivi-chips', role: 'group', 'aria-label': T.chipsLabel });
  const input = el('input', { type: 'text', name: 'q', autocomplete: 'off', maxlength: '500', placeholder: T.placeholder, 'aria-label': T.inputLabel });
  const send = el('button', { type: 'submit', 'aria-label': T.send }, [el('i', { class: 'fa-solid fa-paper-plane', 'aria-hidden': 'true' })]);
  const form = el('form', { class: 'vivi-form' }, [input, send]);

  const panel = el('section', { class: 'vivi-panel', id: 'vivi', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'vivi-t', hidden: '' }, [
    el('div', { class: 'vivi-head' }, [
      el('div', { class: 'vivi-portrait' }, [portraitA, portraitB]),
      el('div', {}, [el('h2', { id: 'vivi-t', text: 'Vivi' }), el('p', { text: T.subtitle }), status]),
      closeBtn,
    ]),
    log, chips, form,
    el('p', { class: 'vivi-note', text: T.note }),
  ]);

  document.body.append(fab, panel);

  // ---------- estados do avatar ----------
  let shown = portraitA, hidden = portraitB, state = 'welcome', successTimer;
  const preload = ['main', 'welcome', 'thinking', 'success'].map(s => { const i = new Image(); i.src = img(s); return i; });
  void preload;
  function setState(s) {
    clearTimeout(successTimer);
    if (s === state) return;
    state = s;
    hidden.src = img(s);
    hidden.classList.remove('out');
    shown.classList.add('out');
    [shown, hidden] = [hidden, shown];
    status.textContent = s === 'thinking' ? T.thinking : '';
    if (s === 'success') successTimer = setTimeout(() => setState('main'), SUCCESS_MS);
  }

  // ---------- mensagens ----------
  const LINK = /(https?:\/\/[^\s]+|linkedin\.com\/in\/[\w-]+|[\w.+-]+@[\w-]+\.[\w.]+|#[a-z][\w-]*)/gi;
  function addMsg(who, text) {
    const m = el('div', { class: `vivi-msg ${who}` });
    if (who === 'bot') {
      let last = 0;
      text.replace(LINK, (match, _g, i) => {
        m.append(text.slice(last, i));
        const href = match.includes('@') ? `mailto:${match}` : match.startsWith('#') || match.startsWith('http') ? match : `https://www.${match}`;
        const a = el('a', { href, text: match });
        if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
        m.append(a);
        last = i + match.length;
      });
      m.append(text.slice(last));
    } else m.textContent = text;
    log.append(m);
    // Mensagem da Vivi: mostra a partir do começo; mensagem da pessoa: rola até o fim.
    log.scrollTop = who === 'bot' && log.children.length > 1 ? m.offsetTop - log.offsetTop - 12 : log.scrollHeight;
    return m;
  }

  function renderChips(list) {
    chips.replaceChildren(...list.map(q => {
      const b = el('button', { type: 'button', text: q });
      b.addEventListener('click', () => ask(q));
      return b;
    }));
  }

  const history = [];
  let busy = false;

  async function answer(q) {
    if (!API) {
      await new Promise(r => setTimeout(r, 700));
      const hit = DEMO.find(([re]) => re.test(q));
      return hit ? hit[1] : DEMO_FALLBACK;
    }
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history }) });
    const data = await res.json().catch(() => ({}));
    if (!data.reply) throw new Error(res.status);
    return data.reply;
  }

  async function ask(q) {
    q = q.trim();
    if (!q || busy) return;
    busy = true; send.disabled = true;
    addMsg('me', q);
    history.push({ role: 'user', content: q });
    chips.replaceChildren();
    input.value = '';
    setState('thinking');
    const typing = el('div', { class: 'vivi-msg bot', 'aria-label': T.typing }, [el('span', { class: 'vivi-typing' }, [el('i'), el('i'), el('i')])]);
    log.append(typing); log.scrollTop = log.scrollHeight;
    try {
      const reply = await answer(q);
      typing.remove();
      addMsg('bot', reply);
      history.push({ role: 'assistant', content: reply });
      setState('success');
    } catch (err) {
      typing.remove();
      addMsg('bot', T.error);
      history.pop();
      setState('main');
    }
    renderChips(CHIPS.filter(c => c !== q));
    busy = false; send.disabled = false;
  }

  // ---------- abrir e fechar ----------
  let started = false;
  function open() {
    panel.hidden = false; fab.hidden = true;
    if (!started) {
      started = true;
      setState('welcome');
      addMsg('bot', WELCOME);
      renderChips(CHIPS);
    } else if (state !== 'thinking') setState('main');
    input.focus();
  }
  function close() {
    panel.hidden = true; fab.hidden = false;
    fab.focus();
  }

  fab.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  form.addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  document.addEventListener('click', e => { const t = e.target.closest('[data-vivi-open]'); if (t) { e.preventDefault(); open(); } });
})();
