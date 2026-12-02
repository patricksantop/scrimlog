# Modelo documental (MongoDB)

Como as 18 tabelas do PostgreSQL viraram 10 coleções, e por quê. As definições exatas (tipos,
faixas e índices) estão em [`db/mongo/schema.js`](../../db/mongo/schema.js).

![Modelo documental](modelo-documental.png)

Setas tracejadas são referências por id: o MongoDB não tem chave estrangeira. Campos com `[ ]` ou
`{ }` são dados incorporados no próprio documento.

## Regra usada para decidir

- **Incorporar** o que só existe dentro de uma entidade e é lido junto com ela.
- **Referenciar por id** o que é compartilhado por muitos documentos (campeões, itens, jogadores)
  ou muda de forma independente.
- **Manter os ids inteiros** do banco original como `_id`, para que os endereços da aplicação
  (`/matches/42`, `/players/7`) e as referências continuem valendo.

## De tabela para coleção

| Tabela (PostgreSQL)         | Onde ficou no MongoDB                     | Por quê                                                                                         |
| --------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| PARTIDA                     | `partidas`                                | Coleção principal                                                                               |
| PARTICIPACAO                | `partidas.participacoes[]`                | Uma partida e seus participantes são sempre lidos e gravados juntos                             |
| PARTICIPACAO_ITEM           | `participacoes[].itemIds[]`               | N:N com ITEM: vira array de ids (os itens são compartilhados)                                  |
| PARTICIPACAO_FEITICO        | `participacoes[].feiticos[{slot, feiticoId}]` | Mantém o slot 1/2 de cada feitiço                                                          |
| PARTICIPACAO_PAGINA_RUNAS   | `participacoes[].paginaRunasId`           | Era 1:1 (a chave primária era o `idParticipacao`): vira um campo                                |
| JOGADOR                     | `jogadores`                               | Coleção de referência                                                                           |
| MAESTRIA                    | `jogadores.maestrias[]`                   | Pertence ao jogador e só aparece no perfil dele                                                 |
| PERFIL_COMPETITIVO          | `jogadores.perfisCompetitivos[]`          | Idem                                                                                            |
| CAMPEAO                     | `campeoes`                                | Coleção de referência                                                                           |
| HABILIDADE                  | `campeoes.habilidades[]`                  | Uma habilidade só existe dentro do seu campeão                                                  |
| PAGINA_RUNAS                | `paginasRunas`                            | Coleção de referência                                                                           |
| PAGINA_RUNAS_CAMINHO        | `paginasRunas.caminhos {primariaId, secundariaId}` | A forma do objeto já garante um primário e um secundário (era `UNIQUE (idPaginaRunas, tipo)`) |
| PAGINA_RUNAS_RUNA           | `paginasRunas.runaIds[]`                  | N:N com RUNA: vira array de ids                                                                 |
| MODO_JOGO, ITEM, FEITICO, RUNA, CAMINHO_RUNA | `modosJogo`, `itens`, `feiticos`, `runas`, `caminhosRuna` | Tabelas de referência copiadas como coleções                                  |
| (sequências IDENTITY)       | `contadores`                              | Gera o próximo id de partida e de participação com `$inc` atômico                               |

## O que o PostgreSQL garantia e quem garante agora

| Garantia no SQL                                      | No MongoDB                                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `NOT NULL`, `CHECK` (faixas, valores permitidos)     | Validador `$jsonSchema` de cada coleção (`db/mongo/schema.js`)                              |
| `UNIQUE` em nomes (apelido, campeão, item…)          | Índices únicos                                                                              |
| Chaves estrangeiras                                  | A API confere que todos os ids existem antes de gravar (regra R1, `lookupRepository`)       |
| `UNIQUE (idPartida, idJogador)` e `(idPartida, equipe, rota)` | Regras R5 a R7 da API (o MongoDB não tem índice único dentro do array de um documento) |
| Transação de 5 comandos no cadastro                  | Um único documento por partida: o `insertOne` já é atômico                                   |
| `ON DELETE CASCADE` de PARTIDA                       | Apagar o documento da partida apaga as participações, que estão dentro dele                  |

## Datas

O `TIMESTAMP` do PostgreSQL não tinha fuso horário. As datas foram gravadas como `Date` em UTC com
o mesmo horário de relógio (20:30 continua 20:30), e a API devolve o mesmo formato de antes:
`2026-01-15T20:30:00` e, para datas sem hora, `2026-05-18` (`server/src/db/dates.js`).
