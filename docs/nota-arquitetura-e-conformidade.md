# Nota de arquitetura e conformidade — Corrente de Apoio

**Propósito:** registrar o racional por trás das decisões de arquitetura e conformidade
(custódia, LGPD, transparência, papéis, stack) e o estado real de implementação de cada uma,
com referência ao código-fonte. Documento de apoio para uma eventual auditoria — não substitui
`especificacao-tecnica.md` (o "o quê"/"como"), complementa com o "por quê" e o "onde está".

**Origem:** consolidação de uma revisão de arquitetura sobre a proposta original do portal.
**Última atualização:** 2026-12-10.

---

## 1. O sistema nunca custodia dinheiro

**Princípio.** O portal registra e exibe; quem movimenta valores é o PSP (Pix via Mercado
Pago; PayPal para o exterior), direto na conta institucional. O progresso da campanha é
alimentado por webhook do PSP, não por lançamento manual.

**Por quê.** Custódia própria de dinheiro de terceiros implica regulação financeira,
superfície de fraude muito maior e responsabilidade civil desproporcional para uma instituição
sem estrutura de compliance financeiro. Delegar a custódia ao PSP elimina essa categoria de
risco inteira.

**Implementação.**
- Nenhum dado de cartão ou chave Pix de doador é armazenado (`docs/especificacao-tecnica.md §1, §5.6`).
- `donations` e `campaigns.arrecadado` só são graváveis pelo Admin SDK — o cliente nunca
  escreve neles (`firestore.rules`, regras `donations` e `campaigns`: `allow write: if false`).
- O caminho de escrita real (webhook do PSP → Cloud Function/rota de API → transação
  atomizando `donations` + incremento de `campaigns.arrecadado` + `audit_log`) está prototipado
  em `src/app/api/dev/simular-doacao/route.ts`, mas **hard-travado ao Firestore Emulator**
  (`if (!process.env.FIRESTORE_EMULATOR_HOST) return 403`) — nunca escreve em projeto real.

**Status: parcial.** O modelo de custódia (nunca-custódia) está corretamente refletido nas
regras de segurança e no desenho de dados. O fluxo Pix via Mercado Pago foi implementado em
modo **sandbox** (`src/app/api/payments/mercadopago/route.ts` e `webhook/route.ts`): exige
token `TEST-`, `next dev` e Firestore Emulator; valida a assinatura HMAC do webhook, consulta o
pagamento no provedor e aplica as mudanças de arrecadação em transação idempotente. Dados do
pagador não são persistidos. O uso de credenciais de produção continua bloqueado; portanto,
**doações reais não estão habilitadas**. PayPal segue como simulação de desenvolvimento.

---

## 2. LGPD e dados sensíveis

**Princípio.** Pedido de ajuda para tratamento de saúde envolve dado sensível (Lei 13.709/2018,
art. 11). O sistema precisa de (a) consentimento explícito do requerente, (b) separação clara
entre o que o curador vê (laudos, documentos) e o que vai ao ar (texto público reescrito), e
(c) controle de acesso a anexos sensíveis.

**Por quê.** Publicar laudo médico (potencialmente de uma criança) em página pública seria
falha grave de proteção de dados e dano à credibilidade institucional. A curadoria humana é o
*gate* obrigatório que impede isso — não é burocracia, é o controle de LGPD do sistema.

**Implementação.**
- `requests` (pedido bruto, com anexos e descrição original) é uma coleção **privada**;
  `campaigns` (texto público) é uma versão **separada**, escrita pelo curador — nunca há
  publicação automática do texto do requerente (`src/lib/types/domain.ts`, `SupportRequest` vs
  `Campaign`; `firestore.rules` regra `requests`: leitura restrita ao próprio requerente,
  curador ou admin).
- Consentimento registrado com timestamp: `SupportRequest.consentimentoLgpdEm`.
- Anexos sensíveis (laudos, documentos) ficam em disco no servidor de aplicação — **não** em
  Storage público — servidos só por rota autenticada que confere papel a cada requisição
  (`src/app/api/anexos/[...path]/route.ts`: exige sessão válida e `role === "curador" | "admin"`
  ou ser o próprio requerente; `Cache-Control: private, no-store`).
- Mesma lógica para comprovantes de repasse (`src/app/api/comprovantes/[...path]/route.ts`).

**Status: implementado no MVP.** O gate de curadoria, a separação pedido/campanha e o controle
de acesso a anexos estão no código, não só na especificação. **Pendente:** política de retenção
com prazo de expurgo automático (mencionada na especificação, `§5.4`) ainda não tem rotina
implementada — hoje os dados ficam retidos indefinidamente.

---

## 3. Transparência como funcionalidade central

**Princípio.** Cada campanha tem página pública de prestação de contas: total arrecadado
(via webhook, não lançamento manual), data do repasse, comprovante anexado pelo financeiro.
Doador anônimo por padrão.

**Por quê.** Transparência auditável é o que permite compliance de empresas doadoras aceitarem
a doação institucional — sem isso, o portal não destrava doação corporativa, que é um dos
objetivos declarados do projeto.

**Implementação.**
- `transfers` só fica público quando a campanha correspondente atinge o status
  `prestacao_publicada` (`firestore.rules`, regra `transfers`).
- Confirmação de repasse **exige comprovante anexado** — a rota rejeita a requisição sem
  arquivo (`src/app/api/financeiro/[campaignId]/route.ts`: `if (!isFile(comprovante) ||
  comprovante.size === 0) return 400`). Isso satisfaz diretamente o critério de aceite
  "impossível marcar `repassado` sem comprovante" (`especificacao-tecnica.md §8`).
- **Segregação de função aplicada em código, não só documentada:** a mesma rota rejeita a
  confirmação de repasse se `campaign.aprovadoPorUid === user.uid` — quem aprovou a campanha
  não pode confirmar o próprio repasse (`src/app/api/financeiro/[campaignId]/route.ts`, linhas
  25–30).
- Doação anônima por padrão: `Donation.anonimo`, calculado a partir da ausência de nome
  informado (ver simulador de webhook, campo `anonimo: !nome`).
- `audit_log`: toda transição relevante grava ator, timestamp e detalhes
  (`src/lib/audit.ts`). **Divergência da especificação:** o desenho original (`§4`) previa cada
  entrada guardando o hash do registro anterior (cadeia de hashes); a implementação atual
  (`appendAuditLog`) grava só `{ tipo, ator, alvo, detalhes, timestamp }`, **sem
  encadeamento de hash**. A âncora criptográfica periódica já era Fase 2 por decisão explícita
  (`§7`); mas o encadeamento básico de hash estava desenhado como parte do MVP e ainda não foi
  implementado — vale decidir conscientemente se entra antes de uma auditoria externa.

**Status: majoritariamente implementado**, com a ressalva do hash-chaining acima.

---

## 4. Multilíngue desde o modelo de dados

**Princípio.** "Irmandades do mundo inteiro" implica pt/en/es no mínimo, com i18n desenhado
desde o início — retrofit depois é caro.

**Implementação atual.** `src/lib/i18n/config.ts` define `locales = ["pt"]` — **só
português está configurado hoje**. O roteamento por `[locale]` já existe na estrutura de
pastas (`src/app/[locale]/...`), o que confirma que o *modelo* foi desenhado para
multilíngue, mas `en`/`es` são Fase 2 por decisão explícita já registrada
(`especificacao-tecnica.md §7`) e não foram implementados.

**Status: modelo pronto, conteúdo pendente (Fase 2, como planejado).**

---

## 5. Papéis e segregação de função

**Princípio.** `requerente`, `curador`, `financeiro`, `admin` — curador aprova conteúdo,
financeiro confirma repasse, ninguém acumula os dois poderes na mesma campanha.

**Implementação.**
- RBAC via custom claims do Firebase Auth (`role`), verificado em toda rota sensível via
  `requireRole`/`getSessionUser` (`src/lib/auth/session.ts`) e nas Firestore Rules
  (`hasRole()`/`isAdmin()` em `firestore.rules`).
- Concessão de papel é ação exclusiva de admin: `PATCH /api/admin/usuarios/[uid]` verifica
  `user.role === "admin"` antes de alterar claim + documento (`src/app/api/admin/usuarios/
  [uid]/route.ts`).
- **Autocadastro é propositalmente limitado.** Login por e-mail/senha ou Google cria conta
  nova automaticamente, mas **só com o papel `requerente`** — é o único papel
  auto-atribuível (`src/app/api/auth/session/route.ts`: provisiona `role: "requerente"` no
  primeiro login de qualquer conta sem claim de papel ainda). Curador, financeiro e admin só
  são concedidos manualmente pela tela `/admin/usuarios`, seja promovendo uma conta existente
  (`RoleSelect`) seja criando a conta já com o papel definido (`POST /api/admin/usuarios`,
  `src/components/admin/CreateUserForm.tsx`) — isso é decisão de produto tomada nesta sessão,
  não estava na especificação original, e vale registrar aqui por ser relevante para a postura
  de segurança: **ninguém se autopromove a papel privilegiado.**
- Segregação de função aprovação/repasse: ver seção 3 acima (verificação em código, não só
  processo).

**Status: implementado e mais restritivo que a especificação original** (a especificação não
detalhava a política de autocadastro; a implementação optou pelo desenho mais seguro).

---

## 6. Stack e decisões de infraestrutura

| Decisão | Razão | Status |
|---|---|---|
| Next.js App Router, SSR real (não export estático) | Server Components leem cookie de sessão, rotas de API fazem upload autenticado — precisa de servidor Node vivo, não só arquivos estáticos | Implementado; produção confirmada em Vercel |
| Firebase Auth (custom claims) + Firestore | Aproveita domínio já existente da equipe em Firebase/GCP; custo próximo de zero em baixa escala | Implementado, projeto `corrente-de-apoio` em produção |
| Anexos sensíveis em disco do servidor, não Firebase Storage | Manter dado de saúde sob infraestrutura da própria instituição; evitar depender do plano pago (Blaze) só por causa do Storage | Implementado (`src/lib/storage/localStorage.ts`) |
| Firebase App Check | Reduzir abuso de API por clientes não confiáveis | Integração reCAPTCHA v3 no cliente e validação Admin nas rotas de cadastro/sessão; ativação ainda depende de chave e variáveis no Vercel e enforcement no Firebase Console |
| Cloud Functions para webhook de pagamento | Isolamento e escalabilidade da automação | **Substituído por rota de API Next.js** (`src/app/api/dev/simular-doacao`, ainda só dev) — decisão pragmática dado que a aplicação já roda como servidor Node persistente; não há Cloud Function real hoje |

---

## 7. Tabela-resumo de rastreabilidade

| Requisito | Evidência no código | Status |
|---|---|---|
| Impossível publicar campanha sem aprovação de curador | `campaigns` só é criada a partir de `requests` pelo fluxo de curadoria (`src/app/api/curadoria/[id]/route.ts`); `firestore.rules` bloqueia escrita direta do cliente | ✅ |
| Impossível marcar `repassado` sem comprovante | `src/app/api/financeiro/[campaignId]/route.ts`, validação de arquivo obrigatório | ✅ |
| Segregação aprovação × repasse | Mesma rota, comparação `aprovadoPorUid` × `user.uid` | ✅ |
| Nenhum anexo sensível sem autenticação e papel correto | `src/app/api/anexos/[...path]/route.ts`, `src/app/api/comprovantes/[...path]/route.ts` | ✅ |
| Cliente nunca escreve `arrecadado`/`donations`/`transfers`/`audit_log` | `firestore.rules` | ✅ |
| Progresso reflete webhook em <1min | Webhook real do PSP não existe ainda; só simulador em dev | ❌ pendente |
| `audit_log` com hash encadeado | `src/lib/audit.ts` grava sem hash do registro anterior | ❌ pendente |
| App Check ativo em produção | `src/lib/security/appCheck.ts`; `src/lib/firebase/client.ts`; rotas `/api/pontos`, `/api/voluntarios`, `/api/pedidos`, `/api/auth/session` | ⚠️ código pronto, ativação externa pendente |
| Retenção/expurgo de dados sensíveis com prazo | Não implementado | ❌ pendente |
| en/es | `locales = ["pt"]` | ⏳ Fase 2, como planejado |
| Firestore Rules testadas com emulador | `tests/firestore-rules.test.cjs`; `npm run test:firestore-rules` | ⚠️ testes básicos de acesso anônimo; cobertura de papéis ainda pendente |
| Autocadastro nunca concede papel privilegiado | `src/app/api/auth/session/route.ts` | ✅ (mais restritivo que a spec original) |

---

## 8. Lacunas conhecidas, em ordem de prioridade para uma auditoria

1. **Webhook real de pagamento (Mercado Pago Pix)** — hoje só existe o simulador de dev.
   Sem isso o sistema não recebe doação real.
2. **Ativar App Check em produção** — configurar chave reCAPTCHA v3 e as variáveis de ambiente,
   depois exigir App Check para Authentication no Firebase Console.
3. **Ampliar testes automatizados das Firestore Rules** — cobrir acessos por papel além dos
   cenários anônimos já automatizados.
4. **Hash-chaining do `audit_log`** — desenhado na especificação (`§4`), implementação atual
   não encadeia.
5. **Política de retenção/expurgo de dado sensível** — mencionada, sem rotina implementada.
6. Nenhum backup automatizado configurado no servidor de produção (registrado também no
   inventário de infraestrutura, fora deste repositório).

## 9. Hardening de segurança — 2026-12-10

Esta seção registra correções feitas após a revisão de segurança, com o risco original,
a mudança aplicada e o que foi verificado. Não representa certificação nem pentest completo.

### E-mail privado na moderação de voluntários

- **Risco:** a listagem de moderação incluía o e-mail privado do voluntário no objeto enviado
  à interface. Mesmo para uma equipe autenticada, esse campo não era necessário para revisar
  o perfil e ampliava o acesso a dado pessoal.
- **Correção:** `VolunteerDirectoryEntry` e `getVolunteerDirectoryEntries` em
  `src/lib/data/volunteers.ts` deixam de incluir/carregar `email`; a tela
  `src/app/(app)/admin/moderacao/page.tsx` também não o renderiza. A revisão continua usando
  os dados públicos do perfil e os metadados de moderação.
- **Princípio de aprendizado:** não basta esconder um dado na interface; a projeção da consulta
  também deve omiti-lo, reduzindo sua circulação e exposição acidental.

### Cabeçalhos HTTP

- **Risco:** respostas sem cabeçalhos defensivos permitem comportamentos desnecessários do
  navegador, como interpretar conteúdo com tipo incorreto ou embutir a página em frames.
- **Correção:** `next.config.mjs` aplica `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` e uma
  `Permissions-Policy` que desativa câmera e microfone e restringe geolocalização à própria
  origem.
- **Verificação:** resposta local de `GET /pt` retornou `200` com os quatro cabeçalhos esperados.
- **Limite:** a implantação de produção ainda não recebeu esta alteração; os cabeçalhos nela
  precisam ser confirmados após um deploy autorizado.

### Verificação e trabalho pendente

- `npm run lint`, `tsc --noEmit` e `git diff --check` passaram após as alterações.
- `npm run test:firestore-rules` passou: três verificações no emulador cobrem leitura anônima
  privada, campanhas publicadas vs. pendentes e bloqueio de criação direta de pedidos.
- Com `FIREBASE_APPCHECK_ENFORCE=true`, as quatro rotas protegidas rejeitaram requisições sem
  token com `401`; o teste foi local e sem token válido.
- No Firestore Emulator isolado (`demo-corrente`), leituras anônimas de `requests` e `donations`
  retornaram `403 PERMISSION_DENIED`, conforme as regras. Não há suíte automatizada para validar
  os diferentes papéis, e essa checagem não testa todo o conjunto de regras.
- Não foi executado teste ativo contra produção nem um pentest completo. As verificações acima
  são regressões locais não destrutivas, não uma certificação de segurança.
- O ambiente de produção foi confirmado como Vercel. Foram aprovados limites por IP:
  `POST /api/pontos` — 5/10 min; `POST /api/voluntarios` — 5/10 min;
  `POST /api/pedidos` — 3/15 min, com bloqueio temporário. Os registros apex e `www` estão em
  DNS-only. **Nenhuma alteração de DNS/WAF foi feita.** A documentação da Cloudflare indica que
  o plano Free tem uma regra, janela de 10 s e não oferece método HTTP no filtro; os limites
  aprovados não se encaixam. Além disso, a Vercel não recomenda proxy reverso externo por perda
  de visibilidade do firewall e sinais de IP. A alternativa recomendada é Vercel Firewall:
  disponível em todos os planos, mas com janela máxima de 10 min e quantidade de regras por
  plano (Hobby: 1; Pro: 40). É preciso confirmar o plano Vercel e ajustar `/api/pedidos` para
  até 10 min ou escolher rate limiting distribuído na aplicação.
- Referências: [Vercel WAF Rate Limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting),
  [Vercel Reverse Proxies](https://vercel.com/docs/security/reverse-proxy) e
  [Cloudflare Rate Limiting Rules](https://developers.cloudflare.com/waf/rate-limiting-rules/).
- O código App Check exige `FIREBASE_APPCHECK_ENFORCE=true` no servidor,
  `NEXT_PUBLIC_FIREBASE_APPCHECK_ENFORCE=true` e
  `NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY` no build do cliente. O usuário confirmou que o app
  web e a chave reCAPTCHA v3 já estão prontos no Firebase/Vercel. Ainda falta configurar ambos
  os flags e ativar enforcement no Firebase Console; faça isso após validar o fluxo com token
  válido e autorizar o deploy correspondente.
- A retenção e o expurgo automático de pedidos, anexos e dados de contato seguem pendentes.
  Os prazos precisam ser aprovados pelo responsável de privacidade antes de automatizar exclusões.
- A suíte automatizada de Firestore Rules também continua pendente; a leitura das regras não
  substitui testes com identidades e papéis no emulador.
