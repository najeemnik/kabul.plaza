-- Preserve the four communities already published on the public website.
-- This seed is idempotent and never overwrites administrator edits.
INSERT INTO "projects" (
  "code", "slug", "name", "address", "description", "tagline", "deed",
  "status", "price_per_sqm", "completion", "floors", "basement_floors",
  "map_x", "map_y", "sun_facing", "sold_out_floors", "published", "sort_order"
) VALUES
(
  'KP-101', 'kp-101-kabul-plaza-ansari',
  '{"fa":"کابل پلازا انصاری","en":"Kabul Plaza Ansari","ps":"کابل پلازا انصاري"}',
  '{"fa":"سرک دوم انصاری، کابل","en":"2nd Ansari Street, Kabul","ps":"دوهم انصاري سړک، کابل"}',
  '{"fa":"اقامت لوکس در قلب شهر، با نورگیر جنوبی و محوطه‌سازی خصوصی.","en":"Boutique residences on our founding avenue with south-facing light.","ps":"د ښار په زړه کې آرام اوسېدل، د جنوب لور ته مخامخ او شخصي انګړ."}',
  '{"fa":"اقامت لوکس در قلب شهر، با نورگیر جنوبی و محوطه‌سازی خصوصی.","en":"Boutique residences on our founding avenue with south-facing light.","ps":"د ښار په زړه کې آرام اوسېدل، د جنوب لور ته مخامخ او شخصي انګړ."}',
  '{"fa":"قباله شرعیه","en":"Sharia Deed","ps":"شرعي قباله"}',
  'active', 1250, 78, 14, 0, 30, 40, true, '[1,2,3,4,9]', true, 1
),
(
  'KP-204', 'kp-204-kabul-plaza-wazir-akbar-khan',
  '{"fa":"کابل پلازا وزیر اکبرخان","en":"Kabul Plaza Wazir Akbar Khan","ps":"کابل پلازا وزیر اکبرخان"}',
  '{"fa":"وزیر اکبرخان، کابل","en":"Wazir Akbar Khan, Kabul","ps":"وزیر اکبرخان، کابل"}',
  '{"fa":"برج سنگ و شیشه در محله معتبر دیپلوماتیک.","en":"A stone-and-glass landmark in the diplomatic quarter.","ps":"د ډیپلوماټیکې سیمې د ډبرو او شیشې نښه."}',
  '{"fa":"برج سنگ و شیشه در محله معتبر دیپلوماتیک.","en":"A stone-and-glass landmark in the diplomatic quarter.","ps":"د ډیپلوماټیکې سیمې د ډبرو او شیشې نښه."}',
  '{"fa":"قباله شرعیه","en":"Sharia Deed","ps":"شرعي قباله"}',
  'active', 1480, 62, 14, 0, 62, 28, true, '[1,2,5,6,7,8,12]', true, 2
),
(
  'KP-309', 'kp-309-kabul-plaza-karte-parwan',
  '{"fa":"کابل پلازا کارته پروان","en":"Kabul Plaza Karte Parwan","ps":"کابل پلازا کارته پروان"}',
  '{"fa":"کارته پروان، کابل","en":"Karte Parwan, Kabul","ps":"کارته پروان، کابل"}',
  '{"fa":"پیش‌فروش اقساطی صفر درصد با تضمین تحویل مرحله‌ای.","en":"Zero-percent installment pre-sale with phased handover guarantee.","ps":"د صفر سلنې قسطي مخکنۍ پلور، د پړاو په پړاو د سپارلو تضمین سره."}',
  '{"fa":"پیش‌فروش اقساطی صفر درصد با تضمین تحویل مرحله‌ای.","en":"Zero-percent installment pre-sale with phased handover guarantee.","ps":"د صفر سلنې قسطي مخکنۍ پلور، د پړاو په پړاو د سپارلو تضمین سره."}',
  '{"fa":"قباله شرعیه","en":"Sharia Deed","ps":"شرعي قباله"}',
  'presale', 980, 24, 10, 0, 22, 70, false, '[1,2]', true, 3
),
(
  'KP-415', 'kp-415-kabul-plaza-gulbahar',
  '{"fa":"کابل پلازا gulbahar","en":"Kabul Plaza Gulbahar","ps":"کابل پلازا ګلبهار"}',
  '{"fa":"شهرک gulbahar، کابل","en":"Gulbahar Center, Kabul","ps":"ګلبهار مرکز، کابل"}',
  '{"fa":"برج‌های دوقلوی آینده با پل آسمانی و لانج اختصاصی ساکنان.","en":"Future twin towers with a sky bridge and residents lounge.","ps":"د راتلونکو دوه برجونو د آسماني پل او د اوسېدونکو لونج سره."}',
  '{"fa":"برج‌های دوقلوی آینده با پل آسمانی و لانج اختصاصی ساکنان.","en":"Future twin towers with a sky bridge and residents lounge.","ps":"د راتلونکو دوه برجونو د آسماني پل او د اوسېدونکو لونج سره."}',
  '{"fa":"قباله شرعیه","en":"Sharia Deed","ps":"شرعي قباله"}',
  'soon', 1650, 8, 18, 0, 74, 66, true, '[]', true, 4
)
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint
WITH seed(code, url, sort_order, is_cover) AS (
  VALUES
    ('KP-101', '/images/community-ansari.jpg', 0, true),
    ('KP-101', '/images/hero-courtyard.jpg', 1, false),
    ('KP-101', '/images/hero-residence.jpg', 2, false),
    ('KP-204', '/images/community-wazir.jpg', 0, true),
    ('KP-204', '/images/hero-tower.jpg', 1, false),
    ('KP-204', '/images/hero-masterplan.jpg', 2, false),
    ('KP-309', '/images/community-karte.jpg', 0, true),
    ('KP-309', '/images/hero-courtyard.jpg', 1, false),
    ('KP-309', '/images/hero-residence.jpg', 2, false),
    ('KP-415', '/images/community-gul.jpg', 0, true),
    ('KP-415', '/images/hero-masterplan.jpg', 1, false),
    ('KP-415', '/images/hero-tower.jpg', 2, false)
)
INSERT INTO "media" ("project_id", "kind", "source", "url", "alt", "sort_order", "is_cover")
SELECT p."id", 'image', 'link', s.url,
       '{"fa":"","en":"","ps":""}'::jsonb, s.sort_order, s.is_cover
FROM seed s
JOIN "projects" p ON p."code" = s.code
WHERE NOT EXISTS (
  SELECT 1 FROM "media" m WHERE m."project_id" = p."id" AND m."url" = s.url
);