CREATE UNIQUE INDEX "sales_id_unit_unique" ON "sales" USING btree ("id","unit_id");--> statement-breakpoint
ALTER TABLE "active_sales" ADD CONSTRAINT "active_sales_match_unit_fk" FOREIGN KEY ("sale_id","unit_id") REFERENCES "public"."sales"("id","unit_id") ON DELETE restrict ON UPDATE no action;
