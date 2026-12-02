# Scrimlog

Registro e busca de partidas de League of Legends, construído sobre o banco `lol_database` do
trabalho de Banco de Dados I.

**Esta é a versão MongoDB** (branch `mongodb`), entrega da **Parte 2 do Trabalho de Banco de
Dados II**, a migração para um banco NoSQL. A versão PostgreSQL da Parte 1 continua no branch
`main`.

Jogadores e times registram suas scrims e depois consultam partidas antigas: quem jogou com qual
campeão, com qual build, e como foi. Não há login: qualquer pessoa com o link pode buscar e
registrar partidas.

| Versão               | Branch    | Banco              | Aplicação no ar                       |
| -------------------- | --------- | ------------------ | ------------------------------------- |
| Parte 2 (esta)       | `mongodb` | MongoDB Atlas      | https://scrimlog-mongodb.onrender.com |
| Parte 1 (relacional) | `main`    | PostgreSQL no Neon | https://scrimlog.onrender.com         |

> **Primeiro acesso pode demorar.** O plano gratuito do Render coloca o servidor para dormir
> quando fica ocioso. A primeira requisição pode levar algumas dezenas de segundos (a aplicação
> mostra "O servidor está acordando…"). Para acordar o servidor antes de testar, abra
> primeiro https://scrimlog-mongodb.onrender.com/api/health e espere aparecer
> `{"status":"ok","db":"ok"}`.

## Telas

### Tema claro (atual)

| Início                                       | Busca                                                  |
| -------------------------------------------- | ------------------------------------------------------ |
| ![Início](docs/screenshots/inicio-claro.png) | ![Busca com filtros](docs/screenshots/busca-claro.png) |

| Detalhe da partida                                        | Perfil do jogador                                        |
| --------------------------------------------------------- | -------------------------------------------------------- |
| ![Detalhe da partida](docs/screenshots/partida-claro.png) | ![Perfil do jogador](docs/screenshots/jogador-claro.png) |

| Registrar partida: equipes                                     | Registrar partida: revisão                                     |
| -------------------------------------------------------------- | -------------------------------------------------------------- |
| ![Etapa Equipes](docs/screenshots/registrar-equipes-claro.png) | ![Etapa Revisão](docs/screenshots/registrar-revisao-claro.png) |

| Partida salva                                                     | Celular                                                                                                                           |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| ![Partida registrada](docs/screenshots/registrar-salva-claro.png) | ![Início no celular](docs/screenshots/celular-inicio-claro.png) ![Partida no celular](docs/screenshots/celular-partida-claro.png) |

### Tema escuro

O visual original, escuro. Ainda não está disponível na aplicação: a opção de tema escuro está
planejada.

| Início                                 | Busca                                            |
| -------------------------------------- | ------------------------------------------------ |
| ![Início](docs/screenshots/inicio.png) | ![Busca com filtros](docs/screenshots/busca.png) |

| Detalhe da partida                                  | Perfil do jogador                                  |
| --------------------------------------------------- | -------------------------------------------------- |
| ![Detalhe da partida](docs/screenshots/partida.png) | ![Perfil do jogador](docs/screenshots/jogador.png) |

| Registrar partida: equipes                               | Registrar partida: revisão                               |
| -------------------------------------------------------- | -------------------------------------------------------- |
| ![Etapa Equipes](docs/screenshots/registrar-equipes.png) | ![Etapa Revisão](docs/screenshots/registrar-revisao.png) |

| Partida salva                                               | Celular                                                                                                               |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| ![Partida registrada](docs/screenshots/registrar-salva.png) | ![Início no celular](docs/screenshots/celular-inicio.png) ![Partida no celular](docs/screenshots/celular-partida.png) |

## O que a aplicação faz

- **Início:** busca rápida por jogador, campeão ou modo; as 4 partidas mais recentes (com o
  jogador de maior KDA de cada time); três destaques calculados no banco.
- **Busca:** filtros por jogador, campeão, rota, modo, resultado e período. Os filtros ficam na
  URL (`/busca?rota=MID&modo=6`), então o link pode ser compartilhado e o botão Voltar os
  restaura.
- **Detalhe da partida:** resumo, os dois times com itens, feitiços e runas de cada jogador, e o
  dano causado por rota.
- **Perfil do jogador:** ranques, resumo (partidas, taxa de vitória, KDA, rota principal),
  maestria de campeões e as últimas 20 partidas.
- **Registrar partida:** assistente em 4 etapas (Partida → Equipes → Builds → Revisão) que valida
  tudo antes de enviar e grava a partida inteira em um único documento.

## Tecnologias

| Camada     | Escolha                                                              |
| ---------- | -------------------------------------------------------------------- |
| Frontend   | React 18, Vite, React Router, TanStack Query, CSS puro com variáveis |
| Backend    | Node.js, Express 5, Zod, helmet, express-rate-limit                  |
| Banco      | MongoDB Atlas, driver oficial `mongodb` com um único cliente         |
| Testes     | Vitest e Supertest, contra o banco `scrimlog_test` no Atlas          |
| Hospedagem | Render (um único serviço web que serve o React e a API)              |

## A migração para MongoDB

As 18 tabelas do PostgreSQL viraram 10 coleções. O modelo completo, com o motivo de cada
decisão, está em [docs/mongodb/MODELO.md](docs/mongodb/MODELO.md).

![Modelo documental](docs/mongodb/modelo-documental.png)

- **`partidas`** guarda cada partida com suas participações dentro dela (`participacoes[]`), e
  cada participação com `itemIds`, `feiticos` e `paginaRunasId`. Isso substitui PARTIDA,
  PARTICIPACAO e as 3 tabelas de ligação da participação. Salvar uma partida é um único
  `insertOne`, atômico, sem transação.
- **`jogadores`** guarda `maestrias[]` e `perfisCompetitivos[]`; **`campeoes`** guarda
  `habilidades[]`; **`paginasRunas`** guarda `caminhos {primariaId, secundariaId}` e `runaIds[]`.
- **`modosJogo`, `itens`, `feiticos`, `runas`, `caminhosRuna`** são as tabelas de referência.
- **`contadores`** substitui o `GENERATED AS IDENTITY`: gera os próximos ids inteiros.

Como foi conferido:

- `npm run db:migrate-from-postgres` termina comparando a contagem de cada uma das 18 tabelas
  com o que chegou ao MongoDB (28.738 linhas, todas presentes).
- `server/scripts/api-snapshot.js` grava as respostas de 589 chamadas à API. As respostas da
  versão MongoDB são idênticas às da versão PostgreSQL.
- `npm run db:buscas` executa as buscas do projeto em MongoDB (e, com `--sql`, também no
  PostgreSQL, para comparar).

## Como rodar a aplicação na sua máquina

### 1. Pré-requisitos

- **Node.js 20.19 ou mais novo** (o npm vem junto). Confira com `node -v`.
- **Git**, para baixar o código.
- **Um cluster MongoDB.** O mais simples é o plano gratuito (M0) do
  [MongoDB Atlas](https://www.mongodb.com/atlas).

### 2. Baixar o código e instalar as dependências

```bash
git clone -b mongodb https://github.com/patricksantop/scrimlog.git
cd scrimlog
npm install
```

O `npm install` na raiz instala tudo de uma vez: o frontend (`client/`) e o backend (`server/`)
são _workspaces_ do mesmo projeto.

### 3. Preparar o MongoDB Atlas

1. Crie um cluster gratuito (M0). A região AWS São Paulo (`sa-east-1`) é a mais próxima.
2. Em **Database Access**, crie um usuário com senha.
3. Em **Network Access**, libere o seu IP. Para o Render, libere `0.0.0.0/0`, porque o plano
   gratuito não tem IP fixo.
4. Em **Connect → Drivers**, copie a _connection string_. Ela tem este formato:
   `mongodb+srv://usuario:senha@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`

### 4. Configurar o `.env`

Crie o arquivo `.env` na raiz do projeto a partir do modelo:

```bash
cp .env.example .env               # Linux, macOS, Git Bash
Copy-Item .env.example .env        # Windows PowerShell
```

Abra o `.env` e cole a connection string, com o usuário e a senha no lugar de `<db_username>` e
`<db_password>`:

```
MONGODB_URI=mongodb+srv://usuario:senha@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB=scrimlog
PORT=3000
```

O `.env` está no `.gitignore` e **nunca** deve ser commitado: ele contém a senha do banco.

### 5. Criar as coleções e carregar os dados

Os dados vêm do banco PostgreSQL da Parte 1. Coloque a connection string dele em `DATABASE_URL`
no `.env` e rode:

```bash
npm run db:migrate-from-postgres                                # banco da aplicação
npm run db:migrate-from-postgres -- --db scrimlog_test --seed-only   # banco dos testes
```

O script cria as 10 coleções com validadores e índices, copia todos os dados e termina com
`Migration finished: every row is in MongoDB.` Ele pode ser executado de novo: as coleções são
recriadas do zero. Sem PostgreSQL, `npm run db:setup` cria só as coleções, vazias.

### 6. Rodar

```bash
npm run dev
```

Isso sobe a API na porta 3000 e o frontend na 5173. Abra **http://localhost:5173** no navegador.
Para confirmar que a API está falando com o banco, abra http://localhost:5173/api/health: deve
aparecer `{"status":"ok","db":"ok"}`. Para parar, use `Ctrl+C` no terminal.

### 7. Opcional: testes e versão de produção

```bash
npm test                     # 121 testes da API contra o banco scrimlog_test
npm run build && npm start   # versão de produção em http://localhost:3000
```

Os testes esperam exatamente as partidas 1 a 310 (originais + seed): eles criam partidas e as
apagam no final. Se algum teste reclamar de totais diferentes, carregue o banco de testes de novo
(passo 5).

### Problemas comuns

| Sintoma                                           | O que fazer                                                                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `MONGODB_URI is not set`                          | O `.env` não existe ou não está na raiz do projeto (mesma pasta do `package.json` principal).                |
| `MONGODB_URI still has the … placeholder`         | Troque `<db_username>` e `<db_password>` pelo usuário e pela senha criados em Database Access.               |
| `MongoServerSelectionError` ou health com `error` | O IP não está liberado em Network Access no Atlas.                                                           |
| `bad auth : authentication failed`                | Usuário ou senha errados. Caracteres especiais na senha precisam ser codificados (`@` vira `%40`).           |
| `EADDRINUSE` (porta 3000 ou 5173 em uso)          | Feche o outro programa que usa a porta. Se mudar o `PORT`, ajuste também o proxy em `client/vite.config.js`. |

### Scripts

| Comando                                | O que faz                                                                     |
| -------------------------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`                          | Sobe a API (porta 3000) e o Vite (porta 5173, com proxy de `/api`)            |
| `npm run build`                        | Gera o frontend de produção em `client/dist`                                  |
| `npm start`                            | Sobe o servidor de produção: API + frontend gerado                            |
| `npm run db:setup`                     | Cria as coleções com validadores `$jsonSchema` e índices (pode rodar de novo) |
| `npm run db:migrate-from-postgres`     | Copia o PostgreSQL (`DATABASE_URL`) para o MongoDB e confere as contagens     |
| `npm run db:buscas`                    | Executa as buscas do projeto em MongoDB e mostra consulta e resultado         |
| `npm test`                             | 121 testes da API (Vitest + Supertest) contra o banco `scrimlog_test`         |
| `npm run db:pg:migrate` / `db:pg:seed` | Scripts da Parte 1, que criam e populam o banco PostgreSQL de origem          |
| `npm run lint` / `npm run format`      | ESLint / Prettier                                                             |

## Principais consultas e onde ficam

Todo o acesso ao banco fica em `server/src/repositories/`. As rotas e os services não falam com o
MongoDB. Os filtros chegam já validados pelo Zod (números e valores permitidos), e o texto da
busca por apelido é escapado antes de virar expressão regular.

| Tela / uso                 | Função                                                                                    | O que a consulta faz                                                                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Busca                      | `matchRepository.search`                                                                  | `$match` com `$elemMatch` (usa os índices), `$unwind` das participações, filtro do resultado com `$expr`, ordenação e `$facet` com a página e o total |
| Partidas recentes (Início) | `matchRepository.findRecent`                                                              | `$group` por partida e time com somas e `$top` para o jogador de maior KDA (era `DISTINCT ON`)                                                        |
| Detalhe da partida         | `matchRepository.findById`, `findParticipants`                                            | Os dados já estão no documento; `$lookup` traz os nomes de jogador, campeão, itens, feitiços e a página de runas com seus caminhos e runas            |
| Lista de jogadores         | `playerRepository.findAll`                                                                | `$lookup` dos jogadores para as partidas, com partidas, vitórias e última partida; busca por apelido com `$regex` sem diferenciar maiúsculas          |
| Perfil do jogador          | `playerRepository.findRanks`, `findSummary`, `findMainRole`, `findMastery`, `findHistory` | Ranques e maestria vêm do próprio documento do jogador; totais, rota principal e histórico vêm de `partidas`                                          |
| Destaques (Início)         | `statsRepository.findTopKda`, `findBestChampion`, `findMostMatches`                       | `$group` com `$match` depois (o `HAVING` do SQL): mínimo de 5 partidas para KDA e de 10 para taxa de vitória                                          |
| Listas e validação         | `lookupRepository.*`                                                                      | Listas para filtros e cadastro, e a conferência de que todos os ids enviados existem (o MongoDB não tem chave estrangeira)                            |
| Cadastro de partida        | `matchRepository.reserveIds`, `insertMatch`                                               | Reserva os ids em `contadores` com `$inc` e grava a partida inteira em um `insertOne`. Se o validador rejeitar o documento, nada é gravado            |

## Regras de cadastro

O servidor é a autoridade e o assistente repete as mesmas regras, com as mesmas mensagens, para
mostrar os erros antes do envio. As mensagens e as regras que envolvem mais de um campo ficam em
`shared/matchRules.js`, usado pelos dois lados.

Exemplos: a data não pode estar no futuro; duração entre 5:00 e 90:00; exatamente 5 jogadores por
time, uma rota cada; um jogador e um campeão só aparecem uma vez por partida (no One For All, uma
vez por time); os abates de um time não passam das mortes do outro; até 6 itens, 2 feitiços
diferentes e uma página de runas por jogador.

## Estrutura

```
client/      React (páginas, componentes, assistente de cadastro, estilos)
server/      Express: routes → services → repositories (todo o acesso ao MongoDB), validação, testes
shared/      regras de cadastro usadas pelo servidor e pelo assistente
db/mongo/    coleções e validadores, migração a partir do PostgreSQL e as buscas em MongoDB
db/          banco da Parte 1: schema.sql, reference-data.sql, seed.js e o dump original em source/
docs/        especificação, modelo documental, mockups e as capturas de tela deste README
render.yaml  configuração do serviço no Render
```

## Deploy (Render + MongoDB Atlas)

1. No Atlas, libere `0.0.0.0/0` em **Network Access** e carregue o banco `scrimlog` (passo 5).
2. No Render: **New → Blueprint**, escolha este repositório e o branch `mongodb` (ele lê o
   `render.yaml` e cria o serviço `scrimlog-mongodb`). Preencha `MONGODB_URI` com a connection
   string. O build roda `npm ci --include=dev && npm run build`, o start roda `npm start`, e o
   health check é `/api/health`.
3. Abra `https://scrimlog-mongodb.onrender.com/api/health`, espere o `{"status":"ok","db":"ok"}`
   e use a aplicação.
