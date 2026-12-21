-- Audit records cannot be changed or removed.
create function forbid_audit_change() returns trigger language plpgsql as $$
begin
  raise exception 'audit_logs is append-only';
end;
$$;
--> statement-breakpoint
create trigger audit_logs_no_update_delete before update or delete on audit_logs
  for each row execute function forbid_audit_change();
--> statement-breakpoint
create trigger audit_logs_no_truncate before truncate on audit_logs
  for each statement execute function forbid_audit_change();
--> statement-breakpoint
-- Supabase exposes the public schema over its Data API. Row level security with no policies
-- denies that path; the application connects as the table owner and is unaffected.
alter table users enable row level security;
--> statement-breakpoint
alter table sessions enable row level security;
--> statement-breakpoint
alter table accounts enable row level security;
--> statement-breakpoint
alter table verification_tokens enable row level security;
--> statement-breakpoint
alter table organizations enable row level security;
--> statement-breakpoint
alter table memberships enable row level security;
--> statement-breakpoint
alter table invitations enable row level security;
--> statement-breakpoint
alter table audit_logs enable row level security;
