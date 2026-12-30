ALTER TABLE curriculum_associations ADD COLUMN interpretation TEXT NOT NULL DEFAULT '';

UPDATE curriculum_associations
SET interpretation = substr(notes, length('解釈:') + 1), notes = ''
WHERE notes LIKE '解釈:%';
