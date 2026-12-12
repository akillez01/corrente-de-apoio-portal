# Deploy na Vercel + anexos no Cloudflare R2

Registro da migração de hospedagem feita em 2026-09-21. Nenhum segredo está neste arquivo.

## Contexto e decisões

| Tema | Situação anterior | Decisão |
|---|---|---|
| Hospedagem | Plesk (`74.208.44.241`), Passenger + `server.js`, DNS no Cloudflare | **Vercel** (conta `akillez01`, projeto `corrente-de-apoio-portal`). Plesk deixa de ser usado. |
| Banco / Auth | Firebase (Firestore + Auth) | **Mantido.** Firestore é usado em 22 arquivos e o Auth (papéis por custom claims, Google) em 4; já há dados e usuários reais. Migrar para Neon seria uma reescrita. |
| Anexos | Disco local (`STORAGE_DIR`) | **Cloudflare R2** (bucket privado `apoio-social`), pois o disco da Vercel é efêmero/somente leitura. |
| Domínio | `daimesolidariedade.org` (zona Cloudflare) | Raiz e `www` configurados na Vercel e respondendo por HTTPS; a raiz redireciona para `www`. A autorização dos domínios no Firebase Authentication ainda precisa ser confirmada. |

## Alterações no código

- `src/lib/storage/localStorage.ts`: mesma API (`saveFile`/`readFile`), agora com dois backends.
  - Se `R2_BUCKET` está definido: usa R2 via `@aws-sdk/client-s3` (endpoint `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com`).
  - Caso contrário: disco em `STORAGE_DIR` (dev local, sem mudança de comportamento).
  - A guarda contra path traversal vale nos dois modos (`safeKey` para o R2).
- Dependência nova: `@aws-sdk/client-s3`.
- `.env.example`: adicionadas `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.
- Verificação: `tsc --noEmit` e `npm run lint` sem erros. `npm run build` foi executado pela própria Vercel com sucesso.
- `server.js` e `scripts/prepare-production.js` não são usados na Vercel (o primeiro era só para o Passenger).

## Vercel

- Projeto vinculado com `vercel link` (gera `.vercel/` e acrescenta `VERCEL_OIDC_TOKEN` ao `.env.local`, ambos ignorados pelo git).
- URLs: `https://corrente-de-apoio-portal.vercel.app` e `https://corrente-de-apoio-portal-achilles-projects-1c25cc7a.vercel.app`.
- Domínios personalizados ativos: `daimesolidariedade.org` e `www.daimesolidariedade.org`.
  O endereço principal é `https://www.daimesolidariedade.org`; a raiz redireciona para `www`.
  Não altere os registros Cloudflare sem necessidade: ambos os domínios estão validados pela
  Vercel e servindo por HTTPS.
- A validação do site não confirma a configuração do Firebase Authentication. Verifique no
  Firebase Console → Authentication → Settings → Authorized domains se os hosts
  `daimesolidariedade.org` e `www.daimesolidariedade.org` estão autorizados; inclua-os se
  estiverem ausentes.
- O primeiro deploy (`vercel deploy`) foi atribuído a **Production** automaticamente. Próximos deploys serão preview, exceto com `--prod`.
- Variáveis encontradas no ambiente **Production** da Vercel (nomes conferidos sem exibir valores):
  - `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_MESSAGING_SENDER_ID`, `_APP_ID` (tipo Config; a API key do app Web é pública por natureza e a proteção está nas regras do Firestore e nos domínios autorizados).
  - `FIREBASE_SERVICE_ACCOUNT_KEY` (Secret).
  - `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false`.
  - `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.
  - `NEXT_PUBLIC_APP_URL` e variáveis de e-mail não constam atualmente no ambiente Production;
    ver **Avisos de novos cadastros**.
  - `STORAGE_DIR` e as variáveis de emulador são locais e não foram cadastradas.
- Smoke test: `/pt` → 200, `/login` → 200, `GET /api/auth/session` → 405 (rota só aceita POST).

## Firebase

- Firebase Console → Authentication → Configurações → **Domínios autorizados**: adicionar
  `corrente-de-apoio-portal.vercel.app` e `corrente-de-apoio-portal-achilles-projects-1c25cc7a.vercel.app`.
  Confirmar também `daimesolidariedade.org` e `www.daimesolidariedade.org`; sem autorização
  dos hosts o login com Google pode falhar. O aviso de "upgrade para Identity Platform" na
  tela de "Vinculação de conta" não é necessário.

## Cloudflare R2

- Bucket `apoio-social` (Automatic, Standard, privado por padrão).
- Token S3 criado no Cloudflare com permissão **Object Read & Write**, restrito ao bucket
  `apoio-social`.
- As quatro variáveis foram cadastradas na Vercel em **Production**:
  `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID` e `R2_SECRET_ACCESS_KEY`.
- `R2_ACCESS_KEY_ID` e `R2_SECRET_ACCESS_KEY` foram cadastradas como **Secret**. Os valores
  nunca são registrados neste documento.
- `src/lib/storage/localStorage.ts` seleciona R2 quando `R2_BUCKET` está configurado e usa
  `STORAGE_DIR` apenas como fallback local.
- O deploy de produção foi atualizado em 2026-09-21:
  `https://corrente-de-apoio-portal-7ktsdwx1c-achilles-projects-1c25cc7a.vercel.app`
  (alias principal: `https://corrente-de-apoio-portal.vercel.app`).

## Logins

- Papéis: `requerente`, `curador`, `assistente_social`, `financeiro`, `editor_conteudo`, `admin`.
- Produção: `achilles.oliveira.souza@gmail.com` (admin, via Google) e `admin@corrente.dev` (admin, e-mail/senha; senha gerada em 2026-08-01, não registrada aqui).
- Login Google de conta nova vira `requerente` automaticamente; os demais papéis só são atribuídos por um admin em `/admin/usuarios`.
- Contas `*@corrente.dev` com senha `senha123` existem só no emulador (`scripts/seed-emulator.js`). Remover/rotacionar o `admin@corrente.dev` de produção quando houver outro admin.
- Criar/redefinir admin: `node scripts/create-admin-user.js --target=production --email=... --password=... --nome=...`.

## Troca de senha (publicada em produção em 2026-09-21)

- `/conta` ("Minha conta", link no cabeçalho): troca de senha com reautenticação (senha atual + nova + confirmação, mín. 8 caracteres). Contas só-Google recebem um link por e-mail para definir senha.
- Tela de login: "Esqueci minha senha" (e-mail de redefinição do Firebase, resposta genérica para não revelar se o e-mail existe).
- Arquivos: `src/components/auth/ChangePasswordForm.tsx`, `src/app/(app)/conta/page.tsx`, `LoginForm.tsx`, `AppHeader.tsx`.
- Sugestão: traduzir o modelo do e-mail em Firebase → Authentication → Modelos.

## Redefinição de senha pelo admin (publicada em 2026-09-21)

- `/admin/usuarios`: botão "Redefinir senha" por usuário (não aparece na própria linha). Chama `POST /api/admin/usuarios/[uid]/senha` (só admin): gera senha temporária, revoga sessões do usuário, registra `senha_redefinida` na auditoria e mostra a senha uma única vez.
- Arquivos: `src/app/api/admin/usuarios/[uid]/senha/route.ts`, `src/components/admin/ResetPasswordButton.tsx`, `admin/usuarios/page.tsx`.

## Avisos de novos cadastros

- O código está preparado para enviar avisos de novas contas, pedidos de apoio, inscrições
  de voluntariado e contas criadas pela administração para `daimesolidariedade@gmail.com`
  (ou para o valor configurado em `SYSTEM_NOTIFICATION_EMAIL`), quando o Resend estiver
  configurado.
- Os avisos contêm apenas o tipo e a referência do cadastro e um link para o portal; não
  incluem dados pessoais, relatos nem anexos. O destinatário precisa entrar com uma conta
  institucional autorizada para consultar informações.
- **Estado em 2026-10-12:** o envio ainda não está habilitado em produção. A listagem das
  variáveis Production da Vercel não contém `RESEND_API_KEY`, `RESEND_FROM_EMAIL`,
  `SYSTEM_NOTIFICATION_EMAIL` nem `NEXT_PUBLIC_APP_URL`. Cadastre as credenciais e o
  remetente verificado no Resend, defina o destinatário `daimesolidariedade@gmail.com` e
  configure `NEXT_PUBLIC_APP_URL=https://www.daimesolidariedade.org`; depois publique novo
  deploy de produção.
- Sem essas variáveis ou se o provedor rejeitar o envio, o cadastro é salvo normalmente e
  a falha fica registrada nos logs do servidor (`notificationSent: false` na resposta da API).
- Configurar um destinatário de e-mail não cria conta nem concede permissões no portal. A
  revisão de inscrições de voluntariado ainda precisa de uma tela interna com acesso
  institucional apropriado.

## Pendências / riscos

Atualizado em 2026-10-22.

1. **Avisos por e-mail:** configurar `RESEND_API_KEY`, `RESEND_FROM_EMAIL`,
   `SYSTEM_NOTIFICATION_EMAIL` e `NEXT_PUBLIC_APP_URL` no ambiente Production e fazer novo
   deploy. Até lá, os cadastros são salvos, mas não há envio de e-mail.
2. **Firebase Authentication:** confirmar que os domínios raiz e `www` estão na lista de
   Authorized domains.
3. O Pix do Mercado Pago está disponível somente em sandbox. Configure credencial `TEST-`,
   segredo do webhook e uma URL pública HTTPS de túnel em `MERCADO_PAGO_WEBHOOK_URL`; selecione
   o evento `payment`. Use as contas de teste de vendedor e comprador do Mercado Pago e o
   Firebase Emulator (`FIRESTORE_EMULATOR_HOST`). O fluxo só funciona com `next dev` e o
   emulador ativo, rejeita token de produção e não grava no Firestore real nem movimenta a
   conta/chave Pix reais. Defina `NEXT_PUBLIC_MERCADO_PAGO_SANDBOX=true` apenas no ambiente local.
   Para este projeto, o Firestore Emulator usa `127.0.0.1:8085` e o Auth Emulator
   `127.0.0.1:9099`; no formulário, use o e-mail da conta compradora de teste do Mercado Pago.
4. Sem backup automático dos dados: o Firestore não tem rotina de export configurada.
5. **Contas e dados de teste em produção:** `servicosocial.teste1@` e
   `servicosocial.teste2@daimesolidariedade.org` (papel `assistente_social`) e os cadastros de
   teste devem ser removidos ao fim do período de testes.
6. Cadastro de acolhimento, telas internas e notícias novas ainda só em português.
7. **Escala dos painéis:** os filtros rodam no servidor sobre a lista leve de cadastros. Teste com
   1.500 cadastros: 0,7–2 s por página no modo de desenvolvimento. Cada abertura de painel lê
   todos os cadastros (cobrança do Firestore por documento lido). Acima de ~10 mil cadastros,
   migrar para consultas indexadas com cursor e um serviço de busca (ex.: Typesense/Algolia).

## Registro de validação — 2026-09-21

- `npx tsc --noEmit`: aprovado.
- `npm run lint`: aprovado.
- `npx vercel deploy --prod --yes`: concluído com status **Ready**.
- Build remoto da Vercel: compilação, verificação de tipos, lint e geração das páginas aprovados.
- Smoke tests em produção:
  - `GET /pt` → `200`.
  - `GET /login` → `200`.
  - `GET /api/pedidos` → `405` (esperado, pois a rota aceita criação via `POST`).
- O limite comum foi centralizado em `src/lib/storage/limits.ts`:
  `MAX_UPLOAD_BYTES = 4 * 1024 * 1024`.
- O limite é aplicado no navegador e no servidor para pedidos, comprovantes e documentos
  de voluntários. A Vercel rejeita requisições acima de aproximadamente 4,5 MB antes da
  execução da rota; por isso o limite de arquivos foi fixado em 4 MB.

## Registro de produção — 2026-10-12

- Deploy Production anterior: `https://corrente-de-apoio-portal-4kprq34ka-achilles-projects-1c25cc7a.vercel.app`.
- Deploy Production atual: `https://corrente-de-apoio-portal-kehaz3jd9-achilles-projects-1c25cc7a.vercel.app`
  — estado **Ready**, publicado em 2026-10-12 às 16:31 (-04:00). Alias principal:
  `https://www.daimesolidariedade.org`.
- `GET https://www.daimesolidariedade.org/pt` → `200`.
- `GET https://www.daimesolidariedade.org/en` e `/login` → `200`.
- As rotas `/admin/conteudo` e `/admin/campanhas` redirecionam para `/login` sem sessão.
- `PUT /api/admin/conteudo` e `POST /api/site-media` sem autenticação → `403`.
- A imagem padrão da página inicial está referenciada no HTML e seu arquivo público retorna `200`.
- `GET https://daimesolidariedade.org/pt` → `308` para
  `https://www.daimesolidariedade.org/pt`.
- O build de produção está ativo; os avisos por e-mail permanecem pendentes da configuração
  do Resend e das variáveis de produção.
- O deploy não cria contas nem define senhas no Firebase Authentication. Para testar login
  de produção, a conta precisa existir no Firebase Auth e ter uma credencial válida; o usuário
  local `admin@corrente.dev` / `senha123` só existe no emulador e não funciona em produção.

## Registro de produção — 2026-12-12

- Commit `5d434ba` (mapa das igrejas, Pix sandbox, App Check opcional, headers de segurança)
  publicado por push na `main`.
- Deploy Production: `https://corrente-de-apoio-portal-a1r5d97dv-achilles-projects-1c25cc7a.vercel.app`
  — estado **Ready**. Aliases: `www.daimesolidariedade.org`, `daimesolidariedade.org` e
  `corrente-de-apoio-portal.vercel.app`.
- Antes do push: `tsc --noEmit`, `npm run lint` e `npm run build` aprovados localmente.
  `test:firestore-rules` não foi executado (precisa do emulador); `firestore.rules` não mudou.
- Smoke tests em produção:
  - `/pt`, `/en`, `/login`, `/pt/integrar`, `/pt/projetar`, `/pt/doar`, `/robots.txt`,
    `/sitemap.xml` → `200`.
  - `/admin/conteudo` e `/servico-social` sem sessão → `307` para `/login`.
  - `PUT /api/admin/conteudo` sem autenticação → `403`.
  - `https://daimesolidariedade.org/pt` → `308` para `https://www.daimesolidariedade.org/pt`.
  - Headers presentes: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
    `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
  - `POST /api/payments/mercadopago` com corpo vazio → `400` (validação). Em produção a rota
    recusa o pagamento antes de chamar o Mercado Pago (`NODE_ENV=production`).
- **App Check ativo em produção** (reCAPTCHA Enterprise). As variáveis
  `FIREBASE_APPCHECK_ENFORCE`, `NEXT_PUBLIC_FIREBASE_APPCHECK_ENFORCE`,
  `NEXT_PUBLIC_FIREBASE_APPCHECK_PROVIDER` e `NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY` estão em
  Production (criadas em 2026-12-11).
  - `POST` sem token em `/api/auth/session`, `/api/pedidos`, `/api/voluntarios` e `/api/pontos`
    → `401` "Validação de segurança inválida." (esperado).
  - Navegador headless em `/login`: `exchangeRecaptchaEnterpriseToken` → `200` (token obtido).
  - O bundle publicado envia `X-Firebase-AppCheck` em login, acolhimento, voluntariado e pontos.
  - Se login ou formulários passarem a falhar com `401`, conferir no Firebase Console → App
    Check o app Web e o domínio `www.daimesolidariedade.org` na chave reCAPTCHA Enterprise.
    Para desligar sem novo código: `FIREBASE_APPCHECK_ENFORCE` e
    `NEXT_PUBLIC_FIREBASE_APPCHECK_ENFORCE` diferentes de `true` e novo deploy.
- Pendente: login real e envio real de formulário com App Check, teste autenticado das telas
  internas e teste manual do mapa e do cadastro de pontos com localização.

## Registro de produção — 2026-12-12 (redesign)

- Commit `5677299`: redesign da página inicial e do painel da equipe (detalhes no commit e em
  `DESIGN.md`). Dependências novas: `gsap` e `@gsap/react`.
- Deploy Production: `https://corrente-de-apoio-portal-oyxfwmgm9-achilles-projects-1c25cc7a.vercel.app`
  — estado **Ready**, alias `www.daimesolidariedade.org`.
- Antes do push: `tsc --noEmit`, `npm run lint` e `npm run build` aprovados; inspetor de design
  da home com 0 falhas em 1440, 768 e 390px; painel conferido logado no Firebase Emulator
  (`/admin`, `/curadoria`, `/admin/usuarios`, `/admin/moderacao`, celular e menu).
- Smoke tests em produção:
  - `/pt`, `/en`, `/login`, `/pt/integrar`, `/pt/doar`, `/doutrina/estrela.jpg` → `200`.
  - `/admin`, `/admin/usuarios`, `/curadoria` sem sessão → `307` para `/login`.
  - Navegador headless em `/pt`: animações do hero ativas, abas dos símbolos (já retiradas) por clique e
    teclado, `prefers-reduced-motion` com conteúdo visível, nenhum erro no console.
- Mudança de comportamento: o login de `admin` agora leva a `/admin` (Visão geral), não mais a
  `/admin/usuarios`.
- A seção "Os símbolos da doutrina" e suas fotos foram retiradas no mesmo dia (ver abaixo).
- Pendente: conferir a Visão geral com conta real e dados reais.

## Seção dos símbolos retirada — 2026-12-12

- Commit `8ec6d5a`, a pedido do cliente ("não é assim"): saíram a seção "Os símbolos da
  doutrina", a linha de créditos das fotos, `src/components/home/DoctrineSymbols.tsx`,
  `src/lib/content/doutrina.ts` e as fotos de `public/doutrina/` (nenhuma foto de terceiros
  continua no site).
- Deploy Production `corrente-de-apoio-portal-kjhx7o82u` — **Ready**. Em produção: `/pt` e
  `/en` → `200`; a página não contém mais o texto da seção nem os créditos;
  `/doutrina/estrela.jpg` → `404`.
- Continua no site o selo desenhado em SVG (estrela de seis pontas com lua e águia) no hero e no
  fechamento (`src/components/home/StarSeal.tsx`).

## Fundo "luz fluente" e botão do assistente — 2026-12-12

- Commit `bba17f6`:
  - `src/components/home/LightField.tsx`: pontos de luz dourada que sobem atrás do conteúdo da
    página inicial, cintilam e reagem à rolagem e ao ponteiro. Canvas preso ao topo (sticky)
    dentro do `<main>`, recortado com `overflow: clip`, então não cobre o rodapé. Pausa com a aba
    oculta; com `prefers-reduced-motion` os pontos ficam parados.
  - Botões que abrem o assistente virtual (flutuante e rodapé): "Precisa de ajuda?" passou a
    "Tire suas dúvidas" (EN: "Ask a question"), para não confundir com o cadastro
    "Preciso de ajuda". O texto do rodapé vem de `assistantHelp` em
    `src/lib/types/siteContent.ts`; se tiver sido salvo pelo painel "Conteúdo do site", o valor
    salvo prevalece.
- Deploy Production `corrente-de-apoio-portal-ezk841vmn` — **Ready**.
- Em produção: `/pt`, `/en`, `/login` → `200`; nenhuma ocorrência de "Precisa de ajuda?" na home;
  navegador headless a 60 quadros por segundo em 1440 e 390px, sem erros no console; com
  movimento reduzido o fundo é desenhado uma vez e não se move.

## Deploy futuro

```bash
npx vercel deploy          # preview
npx vercel deploy --prod   # produção
npx vercel env ls          # conferir variáveis
```

## Painel editorial e publicação de campanhas

- `/admin/conteudo` permite a `editor_conteudo` e `admin` editar textos e imagens públicas em
  português e inglês. Formulários, consentimentos e dados operacionais permanecem fora do CMS.
- `/admin/usuarios` (somente `admin`) atribui a role `editor_conteudo`; contas novas não
  recebem acesso privilegiado por e-mail ou autocadastro. Em 2026-10-12, após solicitação
  explícita, `daimesolidariedade@gmail.com` recebeu `admin` no Firebase Auth e no perfil
  Firestore de produção; o papel foi verificado. Nenhuma senha foi redefinida nessa operação.
- `/admin/campanhas` lista apenas campanhas aprovadas pela curadoria. Publicar requer outro
  UID que não seja o aprovador; campanha e evento de auditoria são gravados em uma transação.
  O status `aprovado` não é público, e somente estados públicos aparecem nas listagens.
- Upload de mídia pública aceita JPEG, PNG, WebP ou AVIF até 4 MB, reprocessa e remove
  metadados antes de salvar em `site-media/`; anexos de solicitações seguem armazenamento
  privado separado.
- As alterações do painel ainda não foram implantadas em produção. Teste autenticado com
  contas autorizadas é pendente; o build local e as verificações de tipos/ESLint passaram.

## Reorganização do portal — publicada em 2026-10-22

Pedido do cliente: novo menu (O que é? · Preciso de Ajuda · Doar · Voluntariar · Projetar ·
Integrar · Mulheres · Juventude · Notícias · Transparência). Telas e coleções estão em
`docs/inventario-de-telas.md`.

- **Rotas novas** com redirecionamento permanente das antigas (`next.config.mjs`).
- **Preciso de ajuda:** cadastro em 4 módulos que cria a conta (Firebase Auth, papel
  `requerente`) e grava em `requests`. A meta deixou de ser obrigatória; a curadoria define
  título e meta ao aprovar uma campanha.
- **Serviço Social:** papel `assistente_social` e prontuário em `atendimentos_sociais`
  (`/servico-social`). O audit log registra só quem alterou e quando, nunca o conteúdo.
- **Voluntariar:** identificação + “Posso oferecer”; diretório `/voluntarios` só para a equipe.
- **Projetar / Integrar:** cadastros públicos (`projetos`, `pontos`) com moderação em
  `/admin/moderacao`; e-mail e telefone dos responsáveis nunca aparecem nas páginas públicas.
- **Notícias:** coleção `noticias`, gerenciada em `/admin/noticias`.
- **Textos:** `getPublicPageCopy` ignora campos salvos que não existem mais nos padrões.
  `scripts/migrar-conteudo-reorganizacao.js` (dry-run por padrão, `--confirm` para aplicar)
  foi executado em produção e não encontrou nada a migrar.
- **Firestore rules** publicadas com `firebase deploy --only firestore:rules --project corrente-de-apoio`.
- **Criar conta com papel:** `node scripts/create-admin-user.js --target=production --role=assistente_social --email=... --password=... --nome="..."`.
- **Deploy:** push na `main` dispara deploy de produção automático na Vercel (integração Git);
  `vercel deploy --prod` continua disponível.

### Anexos (Cloudflare R2) — corrigido em 2026-10-22

- **Sintoma:** cadastro com anexo falhava com “Credenciais do R2 incompletas”.
- **Causa:** `R2_ACCESS_KEY_ID` e `R2_SECRET_ACCESS_KEY` chegavam vazias em tempo de execução,
  e o token R2 do bucket `apoio-social` não existia mais no Cloudflare.
- **Correção:** novo token de conta no Cloudflare (`daime-solidariedade-anexos`, leitura e
  escrita de objetos) e as duas variáveis recadastradas em Production como Sensitive;
  novo deploy de produção. Após o deploy, um cadastro em produção não registrou falha de anexo
  nos logs.
- **Resiliência:** se o armazenamento falhar de novo, o pedido é salvo sem os arquivos, a pessoa
  vê um aviso e a ficha mostra quais anexos não foram salvos (`anexosNaoSalvos`); o erro técnico
  fica só no log (`Falha ao salvar anexos do pedido`).
- **Diagnóstico:** `vercel logs <deployment> | grep -i anexo`. A CLI não mostra valores de
  variáveis Sensitive; um valor de 11 caracteres no `env pull` é o marcador `[encrypted]`.

### robots.txt e sitemap.xml — corrigido em 2026-10-22

- `/robots.txt` e `/sitemap.xml` caíam na rota `[locale]` e retornavam 500. Agora existem
  `src/app/robots.ts` (bloqueia áreas internas e APIs) e `src/app/sitemap.ts` (páginas públicas,
  campanhas, projetos aprovados e notícias, em PT e EN). Segmentos que não são idioma retornam 404.

### Material de teste

- Guia geral para testadores: https://claude.ai/artifact/5wkGoeirfALEs1tbY41qpp
- Teste rápido de cadastro com anexo: https://claude.ai/artifact/4apkD5ZqziawSGfnV4LNhY
- Senhas das contas de teste são entregues por mensagem privada e não constam nos documentos.

### Documentos do atendimento (Serviço Social) — 2026-11-16

- Na ficha do caso (`/servico-social/[id]`), a equipe anexa relatórios, documentos, fotos e
  vídeos (PDF, Word, Excel, ODT, TXT, JPG/PNG/WebP/GIF/HEIC, MP4/MOV/WEBM/3GP). Limites:
  25 MB para documentos e fotos, 500 MB para vídeos e 200 arquivos por caso.
- São sigilosos: só `assistente_social` e `admin` veem. Ficam na subcoleção
  `atendimentos_sociais/{id}/documentos`, e o objeto vai para `atendimentos/{id}/{uuid}.{ext}` no R2.
- O navegador envia direto ao R2 por URL assinada (PUT, 15 min) e abre o arquivo por URL
  assinada (GET, 5 min). Assim o limite de 4,5 MB da Vercel não se aplica.
- **Requisito:** o bucket `apoio-social` precisa de CORS permitindo `PUT` e o cabeçalho
  `Content-Type` vindos de `https://www.daimesolidariedade.org`
  (`wrangler r2 bucket cors set apoio-social --file r2-cors.json`).
- Sem R2 (desenvolvimento), o envio passa pela própria rota com limite de 4 MB.
