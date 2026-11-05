# Scrimlog

Registro e busca de partidas de League of Legends, construído sobre o banco `lol_database` do
trabalho de Banco de Dados I. Entrega da **Parte 1 do Trabalho de Banco de Dados II**, tema
"busca e inserção".

Jogadores e times registram suas scrims e depois consultam partidas antigas: quem jogou com qual
campeão, com qual build, e como foi. Não há login: qualquer pessoa com o link pode buscar e
registrar partidas.

**Aplicação no ar:** https://scrimlog.onrender.com

> **Primeiro acesso pode demorar.** O plano gratuito do Render coloca o servidor para dormir
> quando fica ocioso, e o Neon suspende o banco. A primeira requisição pode levar algumas dezenas
> de segundos (a aplicação mostra "O servidor está acordando…"). Para acordar tudo antes de
> testar, abra primeiro https://scrimlog.onrender.com/api/health e espere aparecer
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
  tudo antes de enviar e grava a partida inteira em uma única transação.

## Tecnologias

| Camada     | Escolha                                                              |
| ---------- | -------------------------------------------------------------------- |
| Frontend   | React 18, Vite, React Router, TanStack Query, CSS puro com variáveis |
| Backend    | Node.js, Express 5, Zod, helmet, express-rate-limit                  |
| Banco      | PostgreSQL no Neon, driver `pg` com um único pool                    |
| Testes     | Vitest e Supertest, contra o banco do Neon                           |
| Hospedagem | Render (um único serviço web que serve o React e a API)              |

## Como rodar a aplicação na sua máquina

### 1. Pré-requisitos

- **Node.js 20.19 ou mais novo** (o npm vem junto). Confira com `node -v`.
- **Git**, para baixar o código.
- **Um banco PostgreSQL.** O mais simples é uma conta gratuita no [Neon](https://neon.tech). Um
  PostgreSQL local também serve (veja "Problemas comuns").

### 2. Baixar o código e instalar as dependências

```bash
git clone https://github.com/patricksantop/scrimlog.git
cd scrimlog
npm install
```

O `npm install` na raiz instala tudo de uma vez: o frontend (`client/`) e o backend (`server/`)
são _workspaces_ do mesmo projeto.

### 3. Criar o banco no Neon

1. Entre em [neon.tech](https://neon.tech) e crie um projeto (a região São Paulo, `sa-east-1`, é a
   mais próxima).
2. Recomendado: crie uma branch `dev` (menu **Branches → New branch**) para testar sem mexer nos
   dados que estão publicados na branch `main`.
3. Clique em **Connect**, escolha a branch e copie a _connection string_. Ela tem este formato:
   `postgresql://usuario:senha@ep-xxxx-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require`

### 4. Configurar o `.env`

Crie o arquivo `.env` na raiz do projeto a partir do modelo:

```bash
cp .env.example .env               # Linux, macOS, Git Bash
Copy-Item .env.example .env        # Windows PowerShell
```

Abra o `.env` e cole a connection string, em uma única linha:

```
DATABASE_URL=postgresql://usuario:senha@ep-xxxx-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require
PORT=3000
```

O `.env` está no `.gitignore` e **nunca** deve ser commitado: ele contém a senha do banco.

### 5. Criar as tabelas e carregar os dados

```bash
npm run db:migrate
npm run db:seed
```

O `db:migrate` deve terminar com `Applied schema.sql` e `Applied reference-data.sql`: as 18 tabelas
foram criadas e as linhas originais do BD I carregadas. O `db:seed` mostra uma tabela com a
contagem de linhas; procure por `partida 310` (10 partidas originais + 300 geradas). Os dois
comandos podem ser executados de novo sem problema.

### 6. Rodar

```bash
npm run dev
```

Isso sobe a API na porta 3000 e o frontend na 5173. Abra **http://localhost:5173** no navegador.
Para confirmar que a API está falando com o banco, abra http://localhost:5173/api/health: deve
aparecer `{"status":"ok","db":"ok"}`. Para parar, use `Ctrl+C` no terminal.

### 7. Opcional: testes e versão de produção

```bash
npm test                     # 109 testes da API contra o banco do .env
npm run build && npm start   # versão de produção em http://localhost:3000
```

Os testes esperam exatamente os dados do seed: eles criam partidas e as apagam no final. Se algum
teste reclamar de totais diferentes, rode `npm run db:seed` de novo.

### Problemas comuns

| Sintoma                                                      | O que fazer                                                                                                  |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL is not set`                                    | O `.env` não existe ou não está na raiz do projeto (mesma pasta do `package.json` principal).                |
| `Invalid URL` ou erro de conexão                             | A connection string está incompleta: confira se está inteira, em uma linha, com o `@` antes do host.         |
| Aviso `SECURITY WARNING: The SSL modes 'prefer', 'require'…` | É só um aviso do driver `pg`; pode ignorar. Para sumir, troque `sslmode=require` por `sslmode=verify-full`.  |
| `EADDRINUSE` (porta 3000 ou 5173 em uso)                     | Feche o outro programa que usa a porta. Se mudar o `PORT`, ajuste também o proxy em `client/vite.config.js`. |
| PostgreSQL local, sem SSL                                    | Termine a connection string com `?sslmode=disable`.                                                          |
| A primeira requisição demora alguns segundos                 | Normal no Neon: o banco "dorme" quando fica ocioso e acorda na primeira consulta.                            |

### Scripts

| Comando                           | O que faz                                                                               |
| --------------------------------- | --------------------------------------------------------------------------------------- |
| `npm run dev`                     | Sobe a API (porta 3000) e o Vite (porta 5173, com proxy de `/api`)                      |
| `npm run build`                   | Gera o frontend de produção em `client/dist`                                            |
| `npm start`                       | Sobe o servidor de produção: API + frontend gerado                                      |
| `npm run db:migrate`              | Executa `db/schema.sql` e `db/reference-data.sql` (pode rodar de novo sem perder dados) |
| `npm run db:seed`                 | Gera as partidas de exemplo; sempre os mesmos dados, e pode rodar de novo               |
| `npm test`                        | 109 testes da API (Vitest + Supertest) contra o banco em `DATABASE_URL`                 |
| `npm run lint` / `npm run format` | ESLint / Prettier                                                                       |

## Banco de dados

O `lol_database.sql` original (MySQL 8.4, 18 tabelas) foi convertido para PostgreSQL:

- `db/schema.sql`: as 18 tabelas, com todos os `CHECK` de `sql_criar_banco.txt`, chaves
  estrangeiras declaradas junto das colunas e restrições novas:
  - `PARTICIPACAO`: um jogador por partida (`UNIQUE (idPartida, idJogador)`) e uma rota por time
    (`UNIQUE (idPartida, equipe, rota)`);
  - `PARTICIPACAO_FEITICO`: dois feitiços diferentes; `PARTICIPACAO_PAGINA_RUNAS`: uma página de
    runas por participação; `PAGINA_RUNAS_CAMINHO`: um caminho primário e um secundário;
  - `ON DELETE CASCADE` de `PARTIDA` até as tabelas de itens, feitiços e runas;
  - índices para as buscas mais usadas.
- `db/reference-data.sql`: todas as linhas originais (310), seguidas do ajuste das sequências de id.
- `db/seed.js`: 300 partidas 5v5 entre 01/01 e 31/10/2026, 50 jogadores e 40 campeões, com
  builds coerentes com a classe do campeão e a rota. Usa um gerador pseudoaleatório com semente
  fixa (2026), então todo mundo do grupo e o banco publicado têm exatamente os mesmos dados.

## Principais consultas SQL e onde ficam

Todo o SQL fica em `server/src/repositories/`, sempre com parâmetros (`$1, $2…`), nunca com texto
do usuário concatenado. As rotas não têm SQL.

| Tela / uso                       | Função                                                                                                                        | Tabelas                                                                                                                                                                                                          | O que a consulta faz                                                                                                                                                                    |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Busca                            | `matchRepository.search`                                                                                                      | PARTICIPACAO, PARTIDA, MODO_JOGO, JOGADOR, CAMPEAO                                                                                                                                                               | Uma linha por participação, com 7 filtros opcionais (`$n IS NULL OR …`), resultado calculado (`equipe = equipeVencedora`), total com `COUNT(*) OVER ()`, ordenação por data e paginação |
| Partidas recentes (Início)       | `matchRepository.findRecent`                                                                                                  | PARTIDA, MODO_JOGO, PARTICIPACAO, JOGADOR, CAMPEAO                                                                                                                                                               | CTEs com as últimas partidas, totais por time (`SUM … GROUP BY`) e o jogador de maior KDA de cada time (`DISTINCT ON`)                                                                  |
| Detalhe da partida               | `matchRepository.findById`, `findParticipants`                                                                                | PARTIDA, MODO_JOGO, PARTICIPACAO, JOGADOR, CAMPEAO, PARTICIPACAO_ITEM, ITEM, PARTICIPACAO_FEITICO, FEITICO, PARTICIPACAO_PAGINA_RUNAS, PAGINA_RUNAS, PAGINA_RUNAS_CAMINHO, CAMINHO_RUNA, PAGINA_RUNAS_RUNA, RUNA | Itens, feitiços (na ordem dos slots) e runas agregados com `json_agg` em subconsultas separadas, sem produto cartesiano entre as tabelas de junção                                      |
| Lista de jogadores               | `playerRepository.findAll`                                                                                                    | JOGADOR, PARTICIPACAO, PARTIDA                                                                                                                                                                                   | `LEFT JOIN` + `GROUP BY` com partidas, vitórias (`COUNT … FILTER`) e última partida; busca por apelido com `ILIKE`                                                                      |
| Perfil do jogador                | `playerRepository.findRanks`, `findSummary`, `findMainRole`, `findMastery`, `findHistory`                                     | JOGADOR, PERFIL_COMPETITIVO, MODO_JOGO, MAESTRIA, CAMPEAO, PARTICIPACAO, PARTIDA                                                                                                                                 | Ranques por modo, totais e vitórias, rota mais jogada, maestria por pontos e as 20 partidas mais recentes                                                                               |
| Destaques (Início)               | `statsRepository.findTopKda`, `findBestChampion`, `findMostMatches`                                                           | PARTICIPACAO, PARTIDA, JOGADOR, CAMPEAO                                                                                                                                                                          | Agregações com `HAVING COUNT(*) >= 5` (maior KDA) e `>= 10` (maior taxa de vitória)                                                                                                     |
| Listas dos filtros e do cadastro | `lookupRepository.find*`                                                                                                      | JOGADOR, CAMPEAO, ITEM, FEITICO, PAGINA_RUNAS, PAGINA_RUNAS_CAMINHO, CAMINHO_RUNA, MODO_JOGO                                                                                                                     | Cada página de runas com os nomes dos caminhos primário e secundário (duas junções com CAMINHO_RUNA)                                                                                    |
| Validação do cadastro            | `lookupRepository.findExistingReferences`                                                                                     | MODO_JOGO, JOGADOR, CAMPEAO, ITEM, FEITICO, PAGINA_RUNAS                                                                                                                                                         | Confere em uma só ida ao banco se todos os ids enviados existem (`WHERE id = ANY($1)` por tabela)                                                                                       |
| Cadastro de partida              | `matchRepository.insertMatch`, `insertParticipations`, `insertItems`, `insertSpells`, `insertRunePages` (em `transaction.js`) | PARTIDA, PARTICIPACAO, PARTICIPACAO_ITEM, PARTICIPACAO_FEITICO, PARTICIPACAO_PAGINA_RUNAS                                                                                                                        | Uma transação com 5 comandos: a partida, as 10 participações com `unnest(...) RETURNING`, e itens, feitiços e runas em lote. Se qualquer um falhar, `ROLLBACK` e nada é gravado         |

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
server/      Express: routes → services → repositories (todo o SQL), validação, testes
shared/      regras de cadastro usadas pelo servidor e pelo assistente
db/          schema.sql, reference-data.sql, seed.js, migrate.js e o dump original em source/
docs/        especificação, mockups e as capturas de tela deste README
render.yaml  configuração do serviço no Render
```

## Deploy (Render + Neon)

1. No Neon, use a branch `main` e copie a string de conexão **pooled** (com `sslmode=require`).
2. Prepare o banco uma vez, a partir da sua máquina:
   `DATABASE_URL="<string da main>" npm run db:migrate` e depois
   `DATABASE_URL="<string da main>" npm run db:seed`.
3. No Render: **New → Blueprint**, escolha este repositório (ele lê o `render.yaml`) e preencha
   `DATABASE_URL` com a mesma string. O build roda `npm ci --include=dev && npm run build` e o
   start roda `npm start`; o health check é `/api/health`.
4. Abra `https://<seu-servico>.onrender.com/api/health` (o deste projeto: https://scrimlog.onrender.com/api/health), espere o `{"status":"ok","db":"ok"}` e use a
   aplicação.
