-- Original rows of lol_database, converted from db/source/lol_database.sql.
-- Generated once from the dump; tables are listed in foreign-key order.
-- Idempotent: ON CONFLICT DO NOTHING keeps existing rows untouched on a re-run.

BEGIN;

INSERT INTO JOGADOR (idJogador, nickname, nivel) VALUES
  (1, 'Faker', 412),
  (2, 'Caps', 387),
  (3, 'ShowMaker', 356),
  (4, 'Chovy', 298),
  (5, 'Canyon', 341),
  (6, 'Ruler', 289),
  (7, 'Rekkles', 276),
  (8, 'Perkz', 302),
  (9, 'Uzi', 245),
  (10, 'Bang', 198)
ON CONFLICT DO NOTHING;

INSERT INTO CAMPEAO (idCampeao, nomeCampeao, classe, funcao, dificuldade, tipoRecurso) VALUES
  (1, 'Ahri', 'Mago', 'Dano Magico', 'MEDIA', 'Mana'),
  (2, 'Yasuo', 'Lutador', 'Dano Fisico', 'DIFICIL', 'Fluxo'),
  (3, 'Lee Sin', 'Lutador', 'Dano Fisico', 'DIFICIL', 'Energia'),
  (4, 'Jinx', 'Atirador', 'Dano Fisico', 'FACIL', 'Mana'),
  (5, 'Thresh', 'Suporte', 'Controle', 'DIFICIL', 'Mana'),
  (6, 'Darius', 'Lutador', 'Dano Fisico', 'FACIL', 'Furia'),
  (7, 'Lux', 'Mago', 'Dano Magico', 'FACIL', 'Mana'),
  (8, 'Zed', 'Assassino', 'Dano Fisico', 'DIFICIL', 'Energia'),
  (9, 'Malphite', 'Tanque', 'Dano Magico', 'FACIL', 'Mana'),
  (10, 'Kaisa', 'Atirador', 'Dano Fisico', 'MEDIA', 'Mana')
ON CONFLICT DO NOTHING;

INSERT INTO MODO_JOGO (idModoJogo, nomeModoJogo, mapa, tipoCompetitivo) VALUES
  (1, 'Ranqueada Solo/Duo', 'Fenda do Invocador', 'Competitivo'),
  (2, 'Ranqueada Flex', 'Fenda do Invocador', 'Competitivo'),
  (3, 'Normal Draft', 'Fenda do Invocador', 'Casual'),
  (4, 'Normal Blind', 'Fenda do Invocador', 'Casual'),
  (5, 'ARAM', 'Abismo do Urso', 'Casual'),
  (6, 'Clash', 'Fenda do Invocador', 'Competitivo'),
  (7, 'Cooperativo vs IA', 'Fenda do Invocador', 'Casual'),
  (8, 'Nexus Blitz', 'Nexus Blitz', 'Casual'),
  (9, 'Ultra Rapid Fire', 'Fenda do Invocador', 'Casual'),
  (10, 'One For All', 'Fenda do Invocador', 'Casual')
ON CONFLICT DO NOTHING;

INSERT INTO ITEM (idItem, nomeItem, categoria, custo) VALUES
  (1, 'Lamina Infinita', 'Ataque Fisico', 3400),
  (2, 'Manto de Rabadon', 'Poder de Habilidade', 3600),
  (3, 'Cota de Malha Espinhenta', 'Resistencia', 2700),
  (4, 'Egide do Sol Nascente', 'Tanque', 3200),
  (5, 'Forca Trindade', 'Hibrido', 3333),
  (6, 'Botas da Mobilidade', 'Utilidade', 1100),
  (7, 'Redencao', 'Suporte', 2300),
  (8, 'Furacao de Runaan', 'Ataque Fisico', 2650),
  (9, 'Cajado do Arcanjo', 'Poder de Habilidade', 3000),
  (10, 'Guardiao de Zeke', 'Suporte', 2400)
ON CONFLICT DO NOTHING;

INSERT INTO FEITICO (idFeitico, nomeFeitico, tempoRecarga) VALUES
  (1, 'Flash', 300),
  (2, 'Ignite', 180),
  (3, 'Teleport', 360),
  (4, 'Heal', 240),
  (5, 'Barrier', 180),
  (6, 'Exhaust', 210),
  (7, 'Ghost', 210),
  (8, 'Cleanse', 210),
  (9, 'Smite', 15),
  (10, 'Clarity', 240)
ON CONFLICT DO NOTHING;

INSERT INTO RUNA (idRuna, nomeRuna, efeito) VALUES
  (1, 'Electrocute', 'Causa dano bonus apos atingir o inimigo com 3 ataques ou habilidades distintas em rapida sucessao'),
  (2, 'Predador', 'Concede velocidade de movimento crescente e um ataque bonus ao alcancar o alvo'),
  (3, 'Conquistador', 'Acumula cura e dano adaptativo a cada ataque ou habilidade que acerta um campeao inimigo'),
  (4, 'Cometa Arcano', 'Dispara um cometa que causa dano magico apos acertar uma habilidade'),
  (5, 'Invocar Aery', 'Envia Aery para causar dano ou conceder escudo entre voce e aliados'),
  (6, 'Golpe Fatal', 'Concede velocidade de ataque crescente ao atacar repetidamente o mesmo alvo'),
  (7, 'Colheita Sombria', 'Executa inimigos com pouca vida concedendo poder permanente'),
  (8, 'Vidro Gelado', 'Reduz a velocidade de movimento de inimigos atingidos por habilidades'),
  (9, 'Guardiao', 'Concede escudo ao aliado mais proximo quando ele recebe dano'),
  (10, 'Presenca Inabalavel', 'Aumenta resistencias apos usar uma habilidade de controle de grupo')
ON CONFLICT DO NOTHING;

INSERT INTO CAMINHO_RUNA (idCaminhoRuna, nomeCaminhoRuna) VALUES
  (7, 'Caminho Ancestral'),
  (10, 'Caminho Celestial'),
  (6, 'Caminho do Vazio'),
  (9, 'Caminho Elemental'),
  (8, 'Caminho Espectral'),
  (4, 'Determinacao'),
  (2, 'Dominacao'),
  (3, 'Feiticaria'),
  (5, 'Inspiracao'),
  (1, 'Precisao')
ON CONFLICT DO NOTHING;

INSERT INTO PAGINA_RUNAS (idPaginaRunas, nomePaginaRuna) VALUES
  (3, 'Build ADC Agressivo'),
  (10, 'Build ADC Hipercarregado'),
  (1, 'Build Assassino AP'),
  (6, 'Build Jungle Ganks'),
  (5, 'Build Lutador Sustain'),
  (4, 'Build Mago Burst'),
  (9, 'Build Mid Poke'),
  (7, 'Build Suporte Utilidade'),
  (2, 'Build Tank Suporte'),
  (8, 'Build Top Split Push')
ON CONFLICT DO NOTHING;

INSERT INTO HABILIDADE (idHabilidade, tipoHabilidade, nomeHabilidade, descricao, danoBase, tempoRecarga, custoRecurso, idCampeao) VALUES
  (1, 'Q', 'Orbe Encantado', 'Ahri lanca um orbe que causa dano magico na ida e na volta', 60, 7, 65, 1),
  (2, 'Q', 'Golpe de Aco', 'Yasuo avanca com sua lamina, causando dano fisico em linha', 50, 4, 1, 2),
  (3, 'Q', 'Guilhotina Sonica', 'Lee Sin dispara uma onda sonora que marca o alvo', 55, 8, 30, 3),
  (4, 'Q', 'Rajada de Fogo', 'Jinx troca de arma e atira uma rajada de foguetes', 20, 6, 40, 4),
  (5, 'Q', 'Foice da Morte', 'Thresh arremessa sua corrente, prendendo o primeiro inimigo atingido', 65, 10, 50, 5),
  (6, 'Q', 'Decadencia', 'Darius golpeia inimigos ao redor, aplicando sangramento', 40, 9, 5, 6),
  (7, 'Q', 'Roseta Luminosa', 'Lux dispara uma esfera de luz que causa dano magico', 45, 8, 45, 7),
  (8, 'Q', 'Shuriken Sombrio', 'Zed lanca shurikens que causam dano fisico', 70, 4, 40, 8),
  (9, 'Q', 'Terremoto', 'Malphite golpeia o solo causando dano em area', 80, 10, 60, 9),
  (10, 'Q', 'Icaros/Sistema de Vinculacao', 'Kaisa dispara projeteis que plantam marcas nos inimigos', 35, 5, 50, 10)
ON CONFLICT DO NOTHING;

INSERT INTO PARTIDA (idPartida, dataHora, duracao, equipeVencedora, idModoJogo) VALUES
  (1, '2026-01-15 20:30:00', 1850, 'VERMELHO', 1),
  (2, '2026-01-22 19:00:00', 2210, 'AZUL', 1),
  (3, '2026-02-03 21:15:00', 1650, 'AZUL', 2),
  (4, '2026-02-10 18:45:00', 1975, 'VERMELHO', 3),
  (5, '2026-03-01 20:00:00', 1420, 'AZUL', 5),
  (6, '2026-03-14 22:00:00', 2350, 'VERMELHO', 6),
  (7, '2026-04-05 19:30:00', 1730, 'AZUL', 1),
  (8, '2026-04-20 21:00:00', 2080, 'VERMELHO', 2),
  (9, '2026-05-02 20:15:00', 1590, 'AZUL', 4),
  (10, '2026-05-18 19:45:00', 2500, 'VERMELHO', 6)
ON CONFLICT DO NOTHING;

INSERT INTO PARTICIPACAO (idParticipacao, kills, deaths, assists, ouro, danoCausado, nivelFinal, rota, equipe, idPartida, idJogador, idCampeao) VALUES
  (1, 8, 2, 10, 14500, 22000, 18, 'MID', 'AZUL', 1, 1, 1),
  (2, 5, 4, 6, 12000, 18000, 17, 'MID', 'VERMELHO', 1, 2, 8),
  (3, 3, 1, 12, 11500, 9000, 16, 'JUNGLE', 'AZUL', 2, 5, 3),
  (4, 2, 3, 9, 10200, 8500, 15, 'JUNGLE', 'VERMELHO', 2, 3, 6),
  (5, 10, 2, 7, 15200, 25000, 18, 'ADC', 'AZUL', 3, 6, 4),
  (6, 6, 5, 5, 11800, 19500, 16, 'ADC', 'VERMELHO', 3, 7, 10),
  (7, 1, 2, 15, 9800, 6000, 17, 'SUPORTE', 'AZUL', 4, 8, 5),
  (8, 0, 4, 11, 8700, 4200, 15, 'SUPORTE', 'VERMELHO', 4, 9, 7),
  (9, 7, 3, 4, 13000, 21000, 16, 'TOP', 'AZUL', 5, 10, 9),
  (10, 4, 2, 8, 10500, 15500, 15, 'TOP', 'VERMELHO', 5, 1, 2),
  (11, 9, 1, 6, 14800, 23500, 18, 'MID', 'AZUL', 6, 4, 1),
  (12, 3, 6, 5, 9700, 12800, 14, 'MID', 'VERMELHO', 6, 2, 8),
  (13, 5, 3, 10, 12300, 16200, 17, 'JUNGLE', 'AZUL', 7, 5, 3),
  (14, 2, 2, 13, 10800, 9700, 16, 'JUNGLE', 'VERMELHO', 7, 3, 6),
  (15, 11, 1, 8, 16000, 27000, 18, 'ADC', 'AZUL', 8, 6, 4),
  (16, 6, 4, 6, 12500, 20100, 16, 'ADC', 'VERMELHO', 8, 7, 10),
  (17, 2, 1, 16, 10300, 7100, 17, 'SUPORTE', 'AZUL', 9, 8, 5),
  (18, 1, 3, 10, 8900, 5300, 15, 'SUPORTE', 'VERMELHO', 9, 9, 7),
  (19, 8, 2, 5, 13600, 22400, 17, 'TOP', 'AZUL', 10, 10, 9),
  (20, 5, 5, 7, 11200, 17800, 16, 'TOP', 'VERMELHO', 10, 1, 2)
ON CONFLICT DO NOTHING;

INSERT INTO PARTICIPACAO_ITEM (idParticipacao, idItem) VALUES
  (2, 1),
  (5, 1),
  (6, 1),
  (12, 1),
  (15, 1),
  (16, 1),
  (1, 2),
  (11, 2),
  (3, 3),
  (4, 3),
  (9, 3),
  (13, 3),
  (14, 3),
  (19, 3),
  (3, 4),
  (9, 4),
  (13, 4),
  (19, 4),
  (4, 5),
  (10, 5),
  (14, 5),
  (20, 5),
  (2, 6),
  (6, 6),
  (10, 6),
  (12, 6),
  (16, 6),
  (20, 6),
  (7, 7),
  (8, 7),
  (17, 7),
  (18, 7),
  (5, 8),
  (15, 8),
  (1, 9),
  (8, 9),
  (11, 9),
  (18, 9),
  (7, 10),
  (17, 10)
ON CONFLICT DO NOTHING;

INSERT INTO PARTICIPACAO_FEITICO (slot, idParticipacao, idFeitico) VALUES
  (1, 1, 1),
  (1, 2, 1),
  (1, 3, 1),
  (1, 4, 1),
  (1, 5, 1),
  (1, 6, 1),
  (1, 7, 1),
  (1, 8, 1),
  (1, 9, 1),
  (1, 10, 1),
  (1, 11, 1),
  (1, 12, 1),
  (1, 13, 1),
  (1, 14, 1),
  (1, 15, 1),
  (1, 16, 1),
  (1, 17, 1),
  (1, 18, 1),
  (1, 19, 1),
  (1, 20, 1),
  (2, 1, 2),
  (2, 11, 2),
  (2, 2, 3),
  (2, 9, 3),
  (2, 12, 3),
  (2, 19, 3),
  (2, 5, 4),
  (2, 6, 4),
  (2, 15, 4),
  (2, 16, 4),
  (2, 8, 5),
  (2, 18, 5),
  (2, 7, 6),
  (2, 17, 6),
  (2, 10, 7),
  (2, 20, 7),
  (2, 3, 9),
  (2, 4, 9),
  (2, 13, 9),
  (2, 14, 9)
ON CONFLICT DO NOTHING;

INSERT INTO PARTICIPACAO_PAGINA_RUNAS (idParticipacao, idPaginaRunas) VALUES
  (2, 1),
  (12, 1),
  (14, 2),
  (6, 3),
  (16, 3),
  (8, 4),
  (18, 4),
  (4, 5),
  (10, 5),
  (20, 5),
  (3, 6),
  (13, 6),
  (7, 7),
  (17, 7),
  (9, 8),
  (19, 8),
  (1, 9),
  (11, 9),
  (5, 10),
  (15, 10)
ON CONFLICT DO NOTHING;

INSERT INTO PAGINA_RUNAS_RUNA (idPaginaRunas, idRuna) VALUES
  (1, 1),
  (3, 1),
  (4, 1),
  (6, 1),
  (9, 1),
  (3, 2),
  (6, 2),
  (10, 2),
  (3, 3),
  (5, 3),
  (6, 3),
  (8, 3),
  (10, 3),
  (1, 4),
  (4, 4),
  (9, 4),
  (2, 5),
  (4, 5),
  (7, 5),
  (9, 5),
  (3, 6),
  (5, 6),
  (8, 6),
  (10, 6),
  (1, 7),
  (4, 7),
  (1, 8),
  (2, 8),
  (6, 8),
  (7, 8),
  (9, 8),
  (2, 9),
  (5, 9),
  (7, 9),
  (8, 9),
  (10, 9),
  (2, 10),
  (5, 10),
  (7, 10),
  (8, 10)
ON CONFLICT DO NOTHING;

INSERT INTO PAGINA_RUNAS_CAMINHO (tipo, idPaginaRunas, idCaminhoRuna) VALUES
  ('PRIMARIA', 1, 2),
  ('SECUNDARIA', 1, 3),
  ('PRIMARIA', 2, 4),
  ('SECUNDARIA', 2, 5),
  ('PRIMARIA', 3, 1),
  ('SECUNDARIA', 3, 2),
  ('SECUNDARIA', 4, 2),
  ('PRIMARIA', 4, 3),
  ('PRIMARIA', 5, 1),
  ('SECUNDARIA', 5, 4),
  ('SECUNDARIA', 6, 1),
  ('PRIMARIA', 6, 2),
  ('SECUNDARIA', 7, 4),
  ('PRIMARIA', 7, 5),
  ('SECUNDARIA', 8, 1),
  ('PRIMARIA', 8, 4),
  ('PRIMARIA', 9, 3),
  ('SECUNDARIA', 9, 5),
  ('PRIMARIA', 10, 1),
  ('SECUNDARIA', 10, 2)
ON CONFLICT DO NOTHING;

INSERT INTO MAESTRIA (nivel, pontuacao, dataUltimaPartida, idJogador, idCampeao) VALUES
  (7, 985000, '2026-05-18', 1, 1),
  (6, 340000, '2026-02-10', 1, 2),
  (7, 720000, '2026-04-05', 1, 8),
  (5, 150000, '2026-04-05', 1, 9),
  (5, 210000, '2026-01-22', 2, 7),
  (7, 610000, '2026-05-02', 2, 8),
  (6, 380000, '2026-03-14', 3, 6),
  (7, 550000, '2026-04-20', 4, 1),
  (6, 295000, '2026-02-03', 5, 3),
  (4, 98000, '2026-01-15', 5, 9),
  (7, 890000, '2026-05-02', 6, 4),
  (6, 405000, '2026-04-20', 7, 10),
  (5, 175000, '2026-02-10', 8, 5),
  (3, 62000, '2026-01-22', 9, 7),
  (6, 320000, '2026-05-18', 10, 9)
ON CONFLICT DO NOTHING;

INSERT INTO PERFIL_COMPETITIVO (MMR, PDL, maiorElo, divisao, idJogador, idModoJogo) VALUES
  (3200, 78, 'DESAFIANTE', 'I', 1, 1),
  (3050, 45, 'DESAFIANTE', 'I', 1, 2),
  (3100, 60, 'DESAFIANTE', 'I', 2, 1),
  (2650, 33, 'MESTRE', 'I', 2, 2),
  (2850, 30, 'GRAO_MESTRE', 'I', 3, 1),
  (2400, 70, 'DIAMANTE', 'I', 3, 2),
  (2900, 12, 'GRAO_MESTRE', 'I', 4, 1),
  (3300, 10, 'DESAFIANTE', 'I', 4, 2),
  (2780, 88, 'MESTRE', 'I', 5, 1),
  (2600, 55, 'MESTRE', 'I', 5, 2),
  (2950, 20, 'GRAO_MESTRE', 'I', 6, 1),
  (2500, 40, 'MESTRE', 'I', 7, 1),
  (2350, 15, 'DIAMANTE', 'I', 8, 2),
  (2200, 65, 'DIAMANTE', 'II', 9, 1),
  (2100, 22, 'DIAMANTE', 'III', 10, 1)
ON CONFLICT DO NOTHING;

-- Move each identity past the explicit ids so the first app insert does not collide.
SELECT setval(pg_get_serial_sequence('jogador', 'idjogador'), (SELECT MAX(idJogador) FROM JOGADOR));
SELECT setval(pg_get_serial_sequence('campeao', 'idcampeao'), (SELECT MAX(idCampeao) FROM CAMPEAO));
SELECT setval(pg_get_serial_sequence('modo_jogo', 'idmodojogo'), (SELECT MAX(idModoJogo) FROM MODO_JOGO));
SELECT setval(pg_get_serial_sequence('item', 'iditem'), (SELECT MAX(idItem) FROM ITEM));
SELECT setval(pg_get_serial_sequence('feitico', 'idfeitico'), (SELECT MAX(idFeitico) FROM FEITICO));
SELECT setval(pg_get_serial_sequence('runa', 'idruna'), (SELECT MAX(idRuna) FROM RUNA));
SELECT setval(pg_get_serial_sequence('caminho_runa', 'idcaminhoruna'), (SELECT MAX(idCaminhoRuna) FROM CAMINHO_RUNA));
SELECT setval(pg_get_serial_sequence('pagina_runas', 'idpaginarunas'), (SELECT MAX(idPaginaRunas) FROM PAGINA_RUNAS));
SELECT setval(pg_get_serial_sequence('habilidade', 'idhabilidade'), (SELECT MAX(idHabilidade) FROM HABILIDADE));
SELECT setval(pg_get_serial_sequence('partida', 'idpartida'), (SELECT MAX(idPartida) FROM PARTIDA));
SELECT setval(pg_get_serial_sequence('participacao', 'idparticipacao'), (SELECT MAX(idParticipacao) FROM PARTICIPACAO));

COMMIT;
