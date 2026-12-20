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

  const WELCOME = 'Olá! Eu sou a Vivi, a assistente virtual da Viviane Santos. 👋\nPosso te contar sobre a trajetória dela, os cases de marketing e as áreas em que ela mais gera valor. Por onde quer começar?';
  const CHIPS = ['Quem é a Viviane?', 'Especialidades', 'Ver cases', 'Experiência com IA e chatbots', 'Como falar com ela'];

  // Respostas do modo de demonstração, tiradas da base de conhecimento.
  const DEMO = [
    [/você é a viviane|vc é a viviane|^é a viviane\?/i, 'Não. Eu sou a Vivi, a assistente virtual da Viviane Santos. Respondo com base nas informações profissionais dela.'],
    [/quem|viviane\?|sobre ela/i, 'A Viviane Santos é líder de Marketing com mais de 17 anos de experiência em marketing, comunicação e produtos, com atuação no Brasil, na Bolívia e em projetos LATAM em multinacionais. Ela conecta estratégia, dados, tecnologia e pessoas para gerar crescimento de receita e melhores experiências para clientes.'],
    [/especialidade|faz|área/i, 'As especialidades dela são gestão estratégica de marketing, marketing regional LATAM, Growth e Performance, E-commerce omnichannel, Product Marketing, CRM e Customer Experience, Branding e geração de demanda B2B, além de transformação digital, dados e IA.'],
    [/case|portf/i, 'São doze cases no portfólio, de canais diretos e omnichannel a busca com IA, CRM, um chatbot de reservas no WhatsApp, growth para delivery, eventos B2B de saúde e marketing regional. Você pode ver todos em #portfolio e filtrar por área.'],
    [/ia\b|intelig|chatbot|bot|whats/i, 'Sim! Ela liderou experimentação em GEO e AIO para visibilidade de marca na busca com IA generativa, e uma POC de chatbot no WhatsApp para reservas e atendimento ao cliente (2022–2023), depois absorvida pela Digital Factory na França. E ela também me criou: eu sou um case dela de assistente virtual com IA.'],
    [/contat|falar|e-?mail|linkedin/i, 'Você pode falar com a Viviane pelo LinkedIn, linkedin.com/in/vivianesantossilva, ou pelo e-mail viviane_hurtado@hotmail.com. O currículo em PDF está na seção de contato do site.'],
    [/idioma|ingl|espanh|língua/i, 'Ela fala português (nativo), inglês e espanhol (fluentes).'],
    [/setor/i, 'Hospitalidade, varejo e delivery, eventos B2B de saúde, produtos digitais e serviços financeiros.'],
    [/oportunidade|vaga|busca|procura/i, 'Ela busca posições de liderança e gestão em Marketing, Growth, Digital, E-commerce, Performance, Produto, Branding, CRM e CX, com escopo Brasil ou LATAM.'],
  ];
  const DEMO_FALLBACK = 'Ainda estou aprendendo a responder perguntas livres. Por enquanto, escolha um dos temas abaixo ou fale com a Viviane pelo LinkedIn.';

  // ---------- interface ----------
  const el = (tag, attrs = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === 'text' ? (n.textContent = v) : n.setAttribute(k, v);
    kids.forEach(k => n.append(k));
    return n;
  };

  const fabImg = el('img', { src: img('compact'), alt: '' });
  const fab = el('button', { type: 'button', class: 'vivi-fab', 'aria-haspopup': 'dialog', 'aria-controls': 'vivi', 'aria-label': 'Conversar com a Vivi, assistente virtual' }, [
    el('span', { class: 'vivi-label', text: 'Fale com a Vivi' }),
    el('span', { class: 'vivi-ring' }, [fabImg]),
  ]);

  const portraitA = el('img', { src: img('welcome'), alt: '' });
  const portraitB = el('img', { src: img('main'), alt: '', class: 'out' });
  const status = el('span', { class: 'vivi-status', 'aria-live': 'polite' });
  const closeBtn = el('button', { type: 'button', class: 'vivi-close', 'aria-label': 'Fechar conversa' }, [el('i', { class: 'fa-solid fa-xmark', 'aria-hidden': 'true' })]);
  const log = el('div', { class: 'vivi-log', role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions' });
  const chips = el('div', { class: 'vivi-chips', role: 'group', 'aria-label': 'Sugestões de perguntas' });
  const input = el('input', { type: 'text', name: 'q', autocomplete: 'off', maxlength: '500', placeholder: 'Escreva sua pergunta', 'aria-label': 'Sua pergunta para a Vivi' });
  const send = el('button', { type: 'submit', 'aria-label': 'Enviar' }, [el('i', { class: 'fa-solid fa-paper-plane', 'aria-hidden': 'true' })]);
  const form = el('form', { class: 'vivi-form' }, [input, send]);

  const panel = el('section', { class: 'vivi-panel', id: 'vivi', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'vivi-t', hidden: '' }, [
    el('div', { class: 'vivi-head' }, [
      el('div', { class: 'vivi-portrait' }, [portraitA, portraitB]),
      el('div', {}, [el('h2', { id: 'vivi-t', text: 'Vivi' }), el('p', { text: 'Assistente virtual de Viviane Santos' }), status]),
      closeBtn,
    ]),
    log, chips, form,
    el('p', { class: 'vivi-note', text: 'Sou uma IA e posso errar. Para assuntos importantes, fale com a Viviane pelo LinkedIn.' }),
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
    status.textContent = s === 'thinking' ? 'Vivi está pensando…' : '';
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
    const typing = el('div', { class: 'vivi-msg bot', 'aria-label': 'Vivi está escrevendo' }, [el('span', { class: 'vivi-typing' }, [el('i'), el('i'), el('i')])]);
    log.append(typing); log.scrollTop = log.scrollHeight;
    try {
      const reply = await answer(q);
      typing.remove();
      addMsg('bot', reply);
      history.push({ role: 'assistant', content: reply });
      setState('success');
    } catch (err) {
      typing.remove();
      addMsg('bot', 'Desculpe, não consegui responder agora. Tente de novo em instantes ou fale com a Viviane pelo LinkedIn.');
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
