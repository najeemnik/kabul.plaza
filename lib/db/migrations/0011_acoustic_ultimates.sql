CREATE TABLE "refund_reversals" (
	"id" serial PRIMARY KEY NOT NULL,
	"refund_id" integer NOT NULL,
	"reason" text NOT NULL,
	"created_by" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "schedule_corrections" (
	"id" serial PRIMARY KEY NOT NULL,
	"sale_id" integer NOT NULL,
	"first_due_date" date NOT NULL,
	"reason" text NOT NULL,
	"created_by" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "refund_reversals" ADD CONSTRAINT "refund_reversals_refund_id_refunds_id_fk" FOREIGN KEY ("refund_id") REFERENCES "public"."refunds"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refund_reversals" ADD CONSTRAINT "refund_reversals_created_by_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admin_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_corrections" ADD CONSTRAINT "schedule_corrections_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_corrections" ADD CONSTRAINT "schedule_corrections_created_by_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admin_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "refund_reversals_refund_unique" ON "refund_reversals" USING btree ("refund_id");--> statement-breakpoint
CREATE INDEX "schedule_corrections_sale_idx" ON "schedule_corrections" USING btree ("sale_id","id");--> statement-breakpoint
CREATE TRIGGER refund_reversals_append_only BEFORE UPDATE OR DELETE ON refund_reversals FOR EACH ROW EXECUTE FUNCTION prevent_financial_history_rewrite();
--> statement-breakpoint
CREATE TRIGGER schedule_corrections_append_only BEFORE UPDATE OR DELETE ON schedule_corrections FOR EACH ROW EXECUTE FUNCTION prevent_financial_history_rewrite();
