# Serviço de IA da Vivi

Pequeno serviço na Cloudflare que recebe as perguntas do site, consulta o Claude com a base de conhecimento (`assistente/base-conhecimento.md`) e devolve a resposta. A chave da API fica guardada na Cloudflare e nunca aparece no site.

## Instalação pelo GitHub (recomendado, funciona pelo celular)

O workflow `.github/workflows/deploy-vivi.yml` publica o serviço sozinho. Basta cadastrar três segredos no repositório, em *Settings > Secrets and variables > Actions > New repository secret*:

| Nome | Onde pegar |
|---|---|
| `CLOUDFLAREAPIVIVIAI` | Cloudflare > *My Profile > API Tokens > Create Token*, modelo **Edit Cloudflare Workers** |
| `CLOUDFLARE_ACCOUNT_ID` (opcional) | Cloudflare > *Workers & Pages*: o Account ID aparece na coluna da direita |
| `CLOUDEKEYVIVIAI` | [console.anthropic.com](https://console.anthropic.com/) > *API Keys* (com alguns dólares de crédito) |

Depois, faça o merge na `main`: o workflow roda sozinho (ou em *Actions > Publicar a Vivi > Run workflow*, se a `main` for a branch padrão do repositório). O endereço do serviço aparece no log, algo como `https://vivi-api.SEU-SUBDOMINIO.workers.dev`. Coloque-o em `window.VIVI_API` no `index.html`.

## Instalação pelo terminal (alternativa, cerca de 10 minutos)

Você vai precisar de uma conta gratuita na [Cloudflare](https://dash.cloudflare.com/sign-up), de uma chave da API da Anthropic ([console.anthropic.com](https://console.anthropic.com/), em *API Keys*, com alguns dólares de crédito) e do [Node.js](https://nodejs.org/) instalado.

No terminal, dentro desta pasta (`worker/`):

```bash
npm install
npx wrangler login                        # abre o navegador para entrar na Cloudflare
npx wrangler secret put ANTHROPIC_API_KEY # cole a chave quando pedir
npx wrangler deploy                       # mostra o endereço, algo como https://vivi-api.SEU-USUARIO.workers.dev
```

Depois, no `index.html` do site, coloque o endereço em:

```html
window.VIVI_API = 'https://vivi-api.SEU-USUARIO.workers.dev';
```

Faça o commit, e a Vivi passa a responder com IA.

## Atualizar a base de conhecimento

Edite `assistente/base-conhecimento.md` e rode `npx wrangler deploy` de novo. O site não precisa mudar.

## Proteções

- Só aceita pedidos vindos do site (`ALLOWED_ORIGINS` em `wrangler.toml`).
- Limite de 10 perguntas por minuto por visitante.
- Perguntas de até 1.000 caracteres e conversas de até 20 mensagens.
- Modelo: Claude Opus 5.5 com esforço baixo (respostas rápidas e econômicas). Se o modelo recusar uma pergunta por segurança, o pedido é refeito automaticamente em outro modelo (`fallbacks: "default"`).
- Sugestão: na Anthropic, defina um limite de gasto mensal em *Settings > Limits*.

## Estatísticas

- **Perguntas feitas à Vivi:** cada pergunta é registrada sem IP nem dados do visitante (e-mails e telefones digitados são trocados por `[e-mail]` e `[número]`). Para ver: Cloudflare > *Workers & Pages* > `vivi-api` > *Observability* (ou *Logs*). No plano gratuito, os registros ficam guardados por alguns dias.
- **Baixar as perguntas (CSV, abre no Excel ou Google Planilhas):** crie o segredo `SENHAPERGUNTAS` no repositório com uma senha sua e faça um novo deploy. Depois, abra `https://vivi-api.fancy-lab-0cc5.workers.dev/perguntas.csv?senha=SUA-SENHA`. O histórico fica guardado sem prazo no KV da Cloudflare (espaço `PERGUNTAS`, criado sozinho no deploy).
- **Quantidade de conversas por dia:** `vivi-api` > *Metrics*.
- **Visitas ao site:** Cloudflare Web Analytics. Em *Analytics & Logs > Web Analytics > Add a site*, informe `vivissantosbrasil.github.io`, copie o token do código que aparece e cole em `var token = ''` no fim do `index.html`.
