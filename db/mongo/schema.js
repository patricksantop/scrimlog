// MongoDB collections for Scrimlog: one $jsonSchema validator per collection (the CHECK and
// NOT NULL constraints of db/schema.sql) and the indexes (UNIQUE constraints and the indexes
// from SPEC 5.3). Used by db/mongo/setup.js; see docs/MONGODB.md for the model.
//
// Collection and field names keep the Portuguese names of the original schema, in camelCase.
// Ids stay the original integers (_id: 42), so URLs such as /matches/42 keep working.

const int = { bsonType: 'int' };
const intMin = (minimum) => ({ bsonType: 'int', minimum });
const intRange = (minimum, maximum) => ({ bsonType: 'int', minimum, maximum });
const str = (maxLength) => ({ bsonType: 'string', minLength: 1, ...(maxLength && { maxLength }) });
const oneOf = (...values) => ({ bsonType: 'string', enum: values });
const date = { bsonType: 'date' };

const object = (properties, required = Object.keys(properties)) => ({
  bsonType: 'object',
  required,
  additionalProperties: false,
  properties,
});
const document = (properties) => object({ _id: intMin(1), ...properties });
const arrayOf = (items, extra = {}) => ({ bsonType: 'array', items, ...extra });

const TEAMS = ['AZUL', 'VERMELHO'];
const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];

export const collections = {
  // JOGADOR + MAESTRIA + PERFIL_COMPETITIVO (both embedded: they belong to one player).
  jogadores: {
    validator: document({
      nickname: str(50),
      nivel: intMin(1),
      maestrias: arrayOf(
        object({
          campeaoId: intMin(1),
          nivel: intRange(0, 7),
          pontuacao: intMin(0),
          dataUltimaPartida: date,
        }),
      ),
      perfisCompetitivos: arrayOf(
        object({
          modoJogoId: intMin(1),
          MMR: intMin(0),
          PDL: intMin(0),
          maiorElo: str(20),
          divisao: str(5),
        }),
      ),
    }),
    indexes: [{ key: { nickname: 1 }, unique: true }, { key: { 'maestrias.campeaoId': 1 } }],
  },

  // CAMPEAO + HABILIDADE (embedded: an ability exists only inside its champion).
  campeoes: {
    validator: document({
      nomeCampeao: str(50),
      classe: str(30),
      funcao: str(30),
      dificuldade: oneOf('FACIL', 'MEDIA', 'DIFICIL'),
      tipoRecurso: str(30),
      habilidades: arrayOf(
        object({
          idHabilidade: intMin(1),
          tipoHabilidade: str(20),
          nomeHabilidade: str(50),
          descricao: str(),
          danoBase: intMin(1),
          tempoRecarga: intMin(1),
          custoRecurso: intMin(1),
        }),
      ),
    }),
    indexes: [{ key: { nomeCampeao: 1 }, unique: true }],
  },

  modosJogo: {
    validator: document({ nomeModoJogo: str(50), mapa: str(50), tipoCompetitivo: str(30) }),
    indexes: [{ key: { nomeModoJogo: 1 }, unique: true }],
  },

  itens: {
    validator: document({ nomeItem: str(50), categoria: str(30), custo: intMin(1) }),
    indexes: [{ key: { nomeItem: 1 }, unique: true }],
  },

  feiticos: {
    validator: document({ nomeFeitico: str(50), tempoRecarga: intMin(1) }),
    indexes: [{ key: { nomeFeitico: 1 }, unique: true }],
  },

  runas: {
    validator: document({ nomeRuna: str(50), efeito: str() }),
    indexes: [{ key: { nomeRuna: 1 }, unique: true }],
  },

  caminhosRuna: {
    validator: document({ nomeCaminhoRuna: str(50) }),
    indexes: [{ key: { nomeCaminhoRuna: 1 }, unique: true }],
  },

  // PAGINA_RUNAS + PAGINA_RUNAS_CAMINHO + PAGINA_RUNAS_RUNA. The object with exactly one
  // primary and one secondary path replaces UNIQUE (idPaginaRunas, tipo).
  paginasRunas: {
    validator: document({
      nomePaginaRuna: str(50),
      caminhos: object({ primariaId: intMin(1), secundariaId: intMin(1) }),
      runaIds: arrayOf(intMin(1), { uniqueItems: true }),
    }),
    indexes: [{ key: { nomePaginaRuna: 1 }, unique: true }],
  },

  // PARTIDA + PARTICIPACAO + PARTICIPACAO_ITEM + PARTICIPACAO_FEITICO +
  // PARTICIPACAO_PAGINA_RUNAS. A match and its 10 participations are read and written
  // together, so they form one document: saving a match is a single atomic insert.
  partidas: {
    validator: document({
      dataHora: date,
      duracao: intMin(1),
      equipeVencedora: oneOf(...TEAMS),
      modoJogoId: intMin(1),
      participacoes: arrayOf(
        object({
          idParticipacao: intMin(1),
          jogadorId: intMin(1),
          campeaoId: intMin(1),
          equipe: oneOf(...TEAMS),
          rota: oneOf(...ROLES),
          kills: intMin(0),
          deaths: intMin(0),
          assists: intMin(0),
          ouro: intMin(0),
          danoCausado: intMin(0),
          nivelFinal: intRange(1, 18),
          itemIds: arrayOf(intMin(1), { uniqueItems: true, maxItems: 6 }),
          feiticos: arrayOf(object({ slot: intRange(1, 2), feiticoId: intMin(1) }), {
            minItems: 2,
            maxItems: 2,
          }),
          paginaRunasId: intMin(1),
        }),
        { minItems: 1, maxItems: 10 },
      ),
    }),
    indexes: [
      { key: { dataHora: -1, _id: -1 } },
      { key: { modoJogoId: 1 } },
      { key: { 'participacoes.idParticipacao': 1 }, unique: true },
      { key: { 'participacoes.jogadorId': 1 } },
      { key: { 'participacoes.campeaoId': 1 } },
      { key: { 'participacoes.itemIds': 1 } },
    ],
  },

  // Replaces GENERATED ... AS IDENTITY: { _id: 'partidas', seq: 339 } holds the last id used.
  contadores: {
    validator: object({ _id: oneOf('partidas', 'participacoes'), seq: int }),
    indexes: [],
  },
};
