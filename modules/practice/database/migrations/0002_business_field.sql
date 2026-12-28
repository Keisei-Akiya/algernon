INSERT INTO fields (id, name, sort_order) VALUES ('ビジネス', 'ビジネス', 13);
--> statement-breakpoint
UPDATE fields SET sort_order = 10 WHERE id = 'マネジメント';
--> statement-breakpoint
UPDATE fields SET sort_order = 11 WHERE id = '会計';
--> statement-breakpoint
UPDATE fields SET sort_order = 12 WHERE id = '金融';
--> statement-breakpoint
DELETE FROM field_closure
WHERE ancestor_id = '情報技術'
  AND descendant_id IN (
    SELECT descendant_id FROM field_closure WHERE ancestor_id = 'マネジメント'
  );
--> statement-breakpoint
INSERT INTO field_closure (ancestor_id, descendant_id, depth) VALUES ('ビジネス', 'ビジネス', 0);
--> statement-breakpoint
INSERT INTO field_closure (ancestor_id, descendant_id, depth)
SELECT 'ビジネス', descendant_id, depth + 1
FROM field_closure
WHERE ancestor_id = 'マネジメント';
--> statement-breakpoint
INSERT INTO field_closure (ancestor_id, descendant_id, depth) VALUES ('ビジネス', '会計', 1), ('ビジネス', '金融', 1);
