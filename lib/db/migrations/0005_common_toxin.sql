ALTER TABLE "installment_plans" ADD CONSTRAINT "installment_months_check" CHECK ("installment_plans"."months" between 6 and 36);--> statement-breakpoint
ALTER TABLE "installment_plans" ADD CONSTRAINT "installment_amounts_check" CHECK ("installment_plans"."down_payment_minor" > 0 and "installment_plans"."monthly_minor" >= 0 and "installment_plans"."final_minor" >= 0);--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_check" CHECK ("payments"."amount_minor" > 0 and "payments"."amount_minor" <= 100000000000000);--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_method_check" CHECK ("payments"."method" in ('cash', 'bank', 'other'));--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_status_check" CHECK ("reservations"."status" in ('pending', 'confirmed', 'cancelled', 'expired', 'converted'));--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_amount_check" CHECK ("sales"."amount_minor" > 0 and "sales"."amount_minor" <= 100000000000000);--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_currency_check" CHECK ("sales"."currency" in ('USD', 'AFN', 'EUR'));--> statement-breakpoint
-- Financial records and unit events are append-only. Corrections require an
-- explicit future reversal workflow, never an unnoticed UPDATE or DELETE.
CREATE FUNCTION prevent_financial_history_rewrite() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'financial history is append-only';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER unit_events_append_only BEFORE UPDATE OR DELETE ON unit_events FOR EACH ROW EXECUTE FUNCTION prevent_financial_history_rewrite();
--> statement-breakpoint
CREATE TRIGGER sales_append_only BEFORE UPDATE OR DELETE ON sales FOR EACH ROW EXECUTE FUNCTION prevent_financial_history_rewrite();
--> statement-breakpoint
CREATE TRIGGER payments_append_only BEFORE UPDATE OR DELETE ON payments FOR EACH ROW EXECUTE FUNCTION prevent_financial_history_rewrite();
--> statement-breakpoint
CREATE TRIGGER installment_plans_append_only BEFORE UPDATE OR DELETE ON installment_plans FOR EACH ROW EXECUTE FUNCTION prevent_financial_history_rewrite();
