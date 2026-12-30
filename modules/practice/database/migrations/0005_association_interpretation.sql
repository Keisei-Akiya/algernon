ALTER TABLE curriculum_associations ADD COLUMN interpretation TEXT NOT NULL DEFAULT '';

UPDATE curriculum_associations
SET notes = ''
WHERE notes LIKE '解釈:%';
