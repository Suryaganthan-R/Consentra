alter table assessments enable row level security;
--> statement-breakpoint
alter table assessment_answers enable row level security;
--> statement-breakpoint
alter table tasks enable row level security;
--> statement-breakpoint
alter table task_comments enable row level security;
--> statement-breakpoint
alter table plans enable row level security;
--> statement-breakpoint
-- Pricing from the product specification. Configuration, not sample data.
insert into plans (id, name, price_monthly_inr, user_limit, features, available, sort_order) values
  ('free', 'Free', 0, 1, '["Readiness assessment","Readiness score","Task plan"]', true, 1),
  ('starter', 'Starter', 2999, 3, '["Data map","Notices and policies","Consent for 1 property","Rights portal"]', false, 2),
  ('growth', 'Growth', 7999, 15, '["Everything in Starter","Unlimited properties","API and webhooks","Breach module","Trust page","Reports"]', false, 3);
