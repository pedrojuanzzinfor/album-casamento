# Álbum de fotos do casamento

Os convidados leem um **QR code**, enviam fotos pelo celular e elas aparecem na galeria do site.
Os noivos têm uma área própria (`/#/anfitriao`) para aprovar, apagar e baixar tudo, e um **telão**
(`/#/telao`) que passa as fotos em tela cheia, atualizando sozinho.

- **Site:** Vite + React + TypeScript, publicado no **GitHub Pages**
- **Banco e fotos:** **Supabase** (plano gratuito): Postgres + Storage
- Fotos HEIC do iPhone são convertidas para JPG, e todas são reduzidas (máx. 2048 px) antes do envio.
  Isso deixa a galeria rápida e faz o plano gratuito (1 GB) render bastante.

## Como o acesso funciona

| Quem | Pode |
| --- | --- |
| Convidado (sem login) | Enviar fotos e ver as publicadas. **Não** consegue apagar nem editar nada. |
| Anfitrião (login com e-mail e senha) | Aprovar, apagar, baixar tudo em .zip, ligar/desligar a aprovação prévia. |

Essas regras são garantidas no banco (RLS do Supabase), e não só na tela.

## Passo a passo

### 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. **SQL Editor → New query**: cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e rode.
3. **Authentication → Users → Add user → Create new user**: informe e-mail e senha que você vai usar
   como anfitrião e marque **Auto Confirm User**.
4. Abra [`supabase/add-host.sql`](supabase/add-host.sql), troque o e-mail pelo mesmo do passo 3 e rode no SQL Editor.
5. **Authentication → Sign In / Providers**: desative **Allow new users to sign up**
   (ninguém mais precisa criar conta).
6. **Project Settings → API**: copie a **Project URL** e a chave **anon public**.
   (Nunca use a chave `service_role` no site.)

### 2. Rodar no seu computador (opcional, para testar)

```bash
cp .env.example .env     # preencha URL, chave anon e nomes
npm install
npm run dev
```

### 3. Publicar no GitHub Pages

1. Crie um repositório no GitHub (pode ter qualquer nome) e envie estes arquivos para a branch `main`.
2. **Settings → Pages → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions**
   - aba **Secrets**: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`
   - aba **Variables** (opcional): `VITE_COUPLE_NAMES` (ex.: `Ana & Pedro`) e `VITE_WEDDING_DATE`
4. Faça um push (ou **Actions → Deploy GitHub Pages → Run workflow**). O site fica em
   `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

O caminho base (`/nome-do-repositorio/`) é configurado automaticamente pelo workflow.

### 4. Gerar o QR code

Abra `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/#/anfitriao` **no endereço publicado**,
entre com seu e-mail e senha e clique em **Baixar QR (PNG para imprimir)**.
Imprima em cartazes ou nas mesas. Teste lendo com o seu celular antes de imprimir.

## Durante e depois da festa

- **Telão:** abra `#/telao` num notebook ou TV. Fotos novas entram na hora.
- **Moderação:** por padrão as fotos aparecem assim que são enviadas e você pode apagar as indesejadas.
  Se preferir aprovar antes, ligue **Aprovar fotos antes de aparecerem** em `/anfitriao`.
- **Baixar tudo:** em `/anfitriao`, **Baixar todas (.zip)**.

## Cuidados com o plano gratuito do Supabase

- Projetos gratuitos são **pausados após 7 dias sem uso**. Abra o site (ou o painel do Supabase) nos dias
  anteriores ao casamento para garantir que está ativo. Se pausar, basta clicar em *Restore* no painel.
- Depois da festa, **baixe o .zip** e guarde uma cópia: o plano gratuito não é um backup.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Checagem de tipos + build de produção |
| `npm run typecheck` | Só TypeScript |
| `npm test` | Testes (Vitest) |
| `npm run lint` | Lint (oxlint) |
