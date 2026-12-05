CREATE TABLE "visit_appointments" (
	"id" serial PRIMARY KEY NOT NULL,
	"inquiry_id" integer NOT NULL,
	"project_id" integer NOT NULL,
	"unit_id" integer,
	"token_hash" text NOT NULL,
	"phone_normalized" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"visitors" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"assigned_to" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "visit_status_check" CHECK ("visit_appointments"."status" in ('pending','confirmed','reschedule_requested','completed','cancelled','rejected')),
	CONSTRAINT "visit_time_check" CHECK ("visit_appointments"."ends_at" > "visit_appointments"."starts_at"),
	CONSTRAINT "visit_visitors_check" CHECK ("visit_appointments"."visitors" between 1 and 20),
	CONSTRAINT "visit_confirmed_staff_check" CHECK ("visit_appointments"."status" <> 'confirmed' or "visit_appointments"."assigned_to" is not null)
);
--> statement-breakpoint
CREATE TABLE "visit_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"appointment_id" integer NOT NULL,
	"actor_id" integer,
	"action" text NOT NULL,
	"note" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "visit_policies" (
	"project_id" integer PRIMARY KEY NOT NULL,
	"timezone" text NOT NULL,
	"weekdays" jsonb NOT NULL,
	"start_minutes" integer NOT NULL,
	"end_minutes" integer NOT NULL,
	"slot_minutes" integer NOT NULL,
	"capacity" integer NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"updated_by" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "visit_policy_zone_check" CHECK ("visit_policies"."timezone" = 'Asia/Kabul'),
	CONSTRAINT "visit_policy_time_check" CHECK ("visit_policies"."start_minutes" >= 0 and "visit_policies"."end_minutes" <= 1440 and "visit_policies"."start_minutes" < "visit_policies"."end_minutes" and "visit_policies"."slot_minutes" between 15 and 120 and "visit_policies"."slot_minutes" % 15 = 0 and ("visit_policies"."end_minutes" - "visit_policies"."start_minutes") % "visit_policies"."slot_minutes" = 0),
	CONSTRAINT "visit_policy_capacity_check" CHECK ("visit_policies"."capacity" between 1 and 20)
);
--> statement-breakpoint
CREATE TABLE "visit_scheduler_lock" (
	"id" integer PRIMARY KEY NOT NULL,
	CONSTRAINT "visit_scheduler_singleton_check" CHECK ("visit_scheduler_lock"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "visit_appointments" ADD CONSTRAINT "visit_appointments_inquiry_id_portal_requests_id_fk" FOREIGN KEY ("inquiry_id") REFERENCES "public"."portal_requests"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit_appointments" ADD CONSTRAINT "visit_appointments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit_appointments" ADD CONSTRAINT "visit_appointments_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit_appointments" ADD CONSTRAINT "visit_appointments_assigned_to_admin_users_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."admin_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit_history" ADD CONSTRAINT "visit_history_appointment_id_visit_appointments_id_fk" FOREIGN KEY ("appointment_id") REFERENCES "public"."visit_appointments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit_history" ADD CONSTRAINT "visit_history_actor_id_admin_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."admin_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit_policies" ADD CONSTRAINT "visit_policies_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit_policies" ADD CONSTRAINT "visit_policies_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."admin_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "visit_inquiry_unique" ON "visit_appointments" USING btree ("inquiry_id");--> statement-breakpoint
CREATE UNIQUE INDEX "visit_token_unique" ON "visit_appointments" USING btree ("token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "visit_active_duplicate_unique" ON "visit_appointments" USING btree ("project_id","starts_at","phone_normalized") WHERE "visit_appointments"."status" in ('pending','confirmed','reschedule_requested');--> statement-breakpoint
CREATE INDEX "visit_project_start_idx" ON "visit_appointments" USING btree ("project_id","starts_at");--> statement-breakpoint
CREATE INDEX "visit_staff_start_idx" ON "visit_appointments" USING btree ("assigned_to","starts_at");--> statement-breakpoint
CREATE INDEX "visit_status_idx" ON "visit_appointments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "visit_unit_idx" ON "visit_appointments" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "visit_history_appointment_idx" ON "visit_history" USING btree ("appointment_id","id");--> statement-breakpoint
INSERT INTO "visit_scheduler_lock" ("id") VALUES (1) ON CONFLICT DO NOTHING;
--> statement-breakpoint
CREATE TRIGGER visit_history_append_only BEFORE UPDATE OR DELETE ON visit_history FOR EACH ROW EXECUTE FUNCTION prevent_financial_history_rewrite();
