-- Correct only the original mixed-language seed values; preserve edited content.
UPDATE projects
SET name = jsonb_set(name, '{fa}', '"کابل پلازا گلبهار"'::jsonb)
WHERE code = 'KP-415' AND name->>'fa' = 'کابل پلازا gulbahar';
--> statement-breakpoint
UPDATE projects
SET address = jsonb_set(address, '{fa}', '"شهرک گلبهار، کابل"'::jsonb)
WHERE code = 'KP-415' AND address->>'fa' = 'شهرک gulbahar، کابل';
