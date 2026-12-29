UPDATE fields SET sort_order = sort_order + 1 WHERE sort_order >= 3;
--> statement-breakpoint
INSERT INTO fields (id, name, sort_order) VALUES ('アーキテクチャ', 'アーキテクチャ', 3), ('DevOps', 'DevOps', 15);
--> statement-breakpoint
INSERT INTO field_closure (ancestor_id, descendant_id, depth) VALUES ('アーキテクチャ', 'アーキテクチャ', 0), ('情報技術', 'アーキテクチャ', 1), ('DevOps', 'DevOps', 0), ('開発', 'DevOps', 1), ('情報技術', 'DevOps', 2);
--> statement-breakpoint
INSERT INTO exams (id, provider_id, code, name, is_sample, acquired, sort_order)
SELECT 'gh-100', 'github', 'GH-100', 'GitHub Administration', 0, 0, MAX(sort_order) + 1 FROM exams;
--> statement-breakpoint
INSERT INTO exams (id, provider_id, code, name, is_sample, acquired, sort_order)
SELECT 'sc-500', 'azure', 'SC-500', 'Cloud and AI Security Engineer', 0, 0, MAX(sort_order) + 1 FROM exams;
--> statement-breakpoint
DELETE FROM exam_fields WHERE exam_id = 'gh-200' AND field_id = '開発';
--> statement-breakpoint
INSERT OR IGNORE INTO exam_fields (exam_id, field_id) VALUES ('gh-100', 'DevOps'), ('gh-200', 'DevOps'), ('sc-500', 'セキュリティ'), ('az-305', 'アーキテクチャ'), ('aws-solutions-architect-associate', 'アーキテクチャ'), ('advanced-system', 'アーキテクチャ');
