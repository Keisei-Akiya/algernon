INSERT OR REPLACE INTO questions (id, prompt, explanation)
VALUES ('q-lighthouse', '架空の灯台が点滅する回数は？', '北の灯台は3回点滅します。');
INSERT OR REPLACE INTO choices (id, question_id, label, is_correct)
VALUES ('c-lighthouse-correct', 'q-lighthouse', '3回', 1),
       ('c-lighthouse-wrong', 'q-lighthouse', '5回', 0);
INSERT OR REPLACE INTO questions (id, prompt, explanation)
VALUES ('q-harbor', '架空の港に停泊する船は？', '青い船です。');
INSERT OR REPLACE INTO choices (id, question_id, label, is_correct)
VALUES ('c-harbor-correct', 'q-harbor', '青い船', 1),
       ('c-harbor-wrong', 'q-harbor', '赤い船', 0);
