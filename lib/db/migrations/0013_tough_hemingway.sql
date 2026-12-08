ALTER TABLE "portal_requests" ADD COLUMN "unit_id" integer;--> statement-breakpoint
ALTER TABLE "portal_requests" ADD CONSTRAINT "portal_requests_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_portal_unit" ON "portal_requests" USING btree ("unit_id");