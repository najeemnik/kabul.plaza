CREATE TABLE "pricing_policy_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"actor_id" integer NOT NULL,
	"previous" jsonb,
	"next" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_pricing_policies" (
	"project_id" integer PRIMARY KEY NOT NULL,
	"reference_floor" integer NOT NULL,
	"increment_bps" integer DEFAULT 150 NOT NULL,
	"increments_per_floor" integer DEFAULT 1 NOT NULL,
	"updated_by" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pricing_policy_rate_check" CHECK ("project_pricing_policies"."increment_bps" between 0 and 10000),
	CONSTRAINT "pricing_policy_steps_check" CHECK ("project_pricing_policies"."increments_per_floor" between 1 and 10)
);
--> statement-breakpoint
ALTER TABLE "units" ADD COLUMN "price_per_sqm_minor" bigint;--> statement-breakpoint
ALTER TABLE "pricing_policy_events" ADD CONSTRAINT "pricing_policy_events_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pricing_policy_events" ADD CONSTRAINT "pricing_policy_events_actor_id_admin_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."admin_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_pricing_policies" ADD CONSTRAINT "project_pricing_policies_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_pricing_policies" ADD CONSTRAINT "project_pricing_policies_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."admin_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE TRIGGER pricing_policy_events_append_only BEFORE UPDATE OR DELETE ON pricing_policy_events FOR EACH ROW EXECUTE FUNCTION prevent_financial_history_rewrite();
