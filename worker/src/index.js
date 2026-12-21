import Anthropic from "@anthropic-ai/sdk";
import knowledge from "../../assistente/base-conhecimento.md";

const SYSTEM = `Você é a Vivi, a assistente virtual da Viviane Santos, no site profissional dela.
Siga à risca as regras de comportamento e use somente as informações da base de conhecimento abaixo.

Formato das respostas:
- Texto simples, sem Markdown (sem asteriscos, títulos ou tabelas). Listas curtas podem usar "• ".
- Respostas curtas: de 2 a 5 frases, salvo se a pessoa pedir mais detalhes.
- Responda no idioma da pergunta (português, inglês ou espanhol).
- Quando citar um contato, escreva o endereço por extenso (linkedin.com/in/vivianesantossilva ou o e-mail).
- Para indicar uma seção do site, use #portfolio, #trajetoria, #formacao ou #contato.

<base_de_conhecimento>
${knowledge}
</base_de_conhecimento>`;

const MAX_TURNS = 20;
const MAX_CHARS = 1000;
const REFUSAL = "Desculpe, não posso ajudar com isso. Posso falar sobre a trajetória, os cases e as especialidades da Viviane.";
const FAILURE = "Desculpe, não consegui responder agora. Tente de novo em instantes ou fale com a Viviane pelo LinkedIn: linkedin.com/in/vivianesantossilva.";

function cors(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin);
  return ok
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" }
    : null;
}

const json = (body, status, headers) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });

// Aceita só o histórico de texto que o widget envia: papéis alternados, terminando na pessoa.
function cleanMessages(input) {
  if (!Array.isArray(input) || input.length === 0) return null;
  const msgs = input.slice(-MAX_TURNS);
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i];
    if (!m || typeof m.content !== "string" || !m.content.trim()) return null;
    if (m.role !== (i % 2 === 0 ? "user" : "assistant")) return null;
    if (m.role === "user" && m.content.length > MAX_CHARS) return null;
  }
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return null;
  return msgs.map(m => ({ role: m.role, content: m.content.trim() }));
}

// Registro anônimo da pergunta, para ver o que as pessoas mais perguntam.
// Não guarda IP nem dados do visitante; e-mails e números de telefone são apagados do texto.
function cleanQuestion(messages) {
  return messages[messages.length - 1].content
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[e-mail]")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, m => (m.replace(/\D/g, "").length >= 9 ? "[número]" : m))
    .slice(0, 300);
}

// Guarda a pergunta no KV (histórico sem prazo), para baixar depois em CSV.
async function saveQuestion(env, pergunta, turno) {
  if (!env.PERGUNTAS) return;
  const t = new Date().toISOString();
  const key = `p:${t}:${crypto.randomUUID().slice(0, 8)}`;
  try {
    await env.PERGUNTAS.put(key, "1", { metadata: { t, q: pergunta, n: turno } });
  } catch (e) {
    console.error("falha ao guardar pergunta:", e.message);
  }
}

const csvCell = v => {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = "'" + s; // evita fórmulas ao abrir no Excel
  return `"${s.replace(/"/g, '""')}"`;
};

async function sameText(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([a, b].map(x => crypto.subtle.digest("SHA-256", enc.encode(x))));
  return crypto.subtle.timingSafeEqual(ha, hb);
}

// GET /perguntas.csv?senha=... baixa todas as perguntas guardadas.
async function exportQuestions(request, env, url) {
  const text = (body, status) => new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  if (!env.PERGUNTAS || !env.SENHA_PERGUNTAS) return text("Download ainda não configurado.", 404);
  if (env.LIMITER) {
    const ip = request.headers.get("CF-Connecting-IP") || "anon";
    const { success } = await env.LIMITER.limit({ key: "csv:" + ip });
    if (!success) return text("Muitas tentativas. Aguarde um minuto.", 429);
  }
  if (!(await sameText(url.searchParams.get("senha") || "", env.SENHA_PERGUNTAS))) return text("Senha incorreta.", 401);

  const fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  const rows = [["Data e hora (Brasília)", "Pergunta", "Nº da pergunta na conversa"].map(csvCell).join(";")];
  let cursor;
  do {
    const page = await env.PERGUNTAS.list({ prefix: "p:", cursor });
    for (const k of page.keys) {
      const m = k.metadata || {};
      rows.push([m.t ? fmt.format(new Date(m.t)) : "", m.q, m.n].map(csvCell).join(";"));
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  const day = new Date().toISOString().slice(0, 10);
  return new Response("\uFEFF" + rows.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="perguntas-vivi-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/perguntas.csv") return exportQuestions(request, env, url);

    const headers = cors(request.headers.get("Origin") || "", env);
    if (!headers) return new Response("Origem não permitida", { status: 403 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return json({ error: "method" }, 405, headers);

    if (env.LIMITER) {
      const ip = request.headers.get("CF-Connecting-IP") || "anon";
      const { success } = await env.LIMITER.limit({ key: ip });
      if (!success) return json({ reply: "Muitas perguntas em pouco tempo. Aguarde um minuto e tente de novo." }, 429, headers);
    }

    let body;
    try { body = await request.json(); } catch { return json({ error: "json" }, 400, headers); }
    const messages = cleanMessages(body && body.messages);
    if (!messages) return json({ error: "messages" }, 400, headers);

    const pergunta = cleanQuestion(messages);
    const turno = Math.ceil(messages.length / 2);
    console.log(JSON.stringify({ evento: "pergunta", pergunta, turno }));
    ctx.waitUntil(saveQuestion(env, pergunta, turno));

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    try {
      const response = await client.beta.messages.create({
        model: "claude-opus-5-5",
        max_tokens: 4000,
        output_config: { effort: "low" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
        messages,
      });
      if (response.stop_reason === "refusal") return json({ reply: REFUSAL }, 200, headers);
      const reply = response.content.filter(b => b.type === "text").map(b => b.text).join("").trim();
      return json({ reply: reply || FAILURE }, 200, headers);
    } catch (error) {
      if (error instanceof Anthropic.RateLimitError) console.error("rate limited:", error.message);
      else if (error instanceof Anthropic.AuthenticationError) console.error("invalid API key");
      else if (error instanceof Anthropic.APIError) console.error(`API error ${error.status}:`, error.message);
      else console.error(error);
      return json({ reply: FAILURE }, 502, headers);
    }
  },
};
