CREATE TABLE questions (
  id TEXT PRIMARY KEY NOT NULL,
  prompt TEXT NOT NULL,
  explanation TEXT NOT NULL
);

CREATE TABLE choices (
  id TEXT PRIMARY KEY NOT NULL,
  question_id TEXT NOT NULL REFERENCES questions(id),
  label TEXT NOT NULL,
  is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1))
);

CREATE INDEX choices_question_id_idx ON choices(question_id);
