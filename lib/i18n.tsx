"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Lang } from "@/data/projects";

export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: "fa", label: "فارسی / دری", short: "فا" },
  { code: "en", label: "English", short: "EN" },
  { code: "ps", label: "پښتو", short: "پښ" },
];

const en = {
  topbar: {
    address: "Head Office: Kabul Plaza, No. 4, 2nd Ansari Street, Kabul, Afghanistan",
    phone: "+93 70 777 7677",
    trust: "Verified Sharia Deeds · 2-Year Warranty",
    hours: "Saturday – Thursday, 8:00 AM – 6:30 PM",
  },
  weather: {
    location: "Kabul, Afghanistan",
    now: "Now in Kabul",
    clear: "Clear",
    partlyCloudy: "Partly cloudy",
    cloudy: "Cloudy",
    fog: "Fog",
    drizzle: "Drizzle",
    rain: "Rain",
    snow: "Snow",
    showers: "Showers",
    storm: "Thunderstorm",
    unavailable: "Weather unavailable",
  },
  nav: {
    about: "About",
    meetBuilders: "Meet the Builders",
    ourStory: "Our Company",
    values: "Values & Vision",
    testimonials: "Testimonials",
    engineering: "Engineering Standards",
    communities: "Communities",
    areaMap: "Area Map — All Communities",
    resources: "Resources",
    realtor: "Realtor Partners",
    homeowner: "Homeowner Warranty",
    land: "We Buy / Build Building",
    weBuy: "We Buy lands",
    weBuild: "We Build building",
    contact: "Contact Us",
    menu: "Menu",
    close: "Close",
    home: "Home",
    more: "More",
    gallery: "Gallery",
    language: "Language",
    theme: "Switch day / night shift",
    themeLight: "Day shift",
    themeDark: "Night shift",
  },
  hero: {
    eyebrow: "Kabul Plaza Construction & Development",
    titleA: "A Place for",
    titleB: "Better Living",
    brand: "Kabul Plaza",
    subtitle:
      "Sunlit residences, verified Sharia deeds, and a builder's promise — crafted in travertine, glass, and quiet confidence in the heart of Kabul.",
    ctaGallery: "New Gallery",
    ctaMap: "Home — Map",
    ctaBuild: "We Build building",
    statCommunities: "Flagship Communities",
    statWarranty: "Builder Warranty",
    statDeeds: "Verified Sharia Deeds",
    yearShort: "yr",
    explore: "Explore Project",
    prev: "Previous slide",
    next: "Next slide",
    slide: "Slide",
    slides: [
      {
        title: "Kabul Plaza Ansari",
        caption: "Our founding address on 2nd Ansari Street — south-facing residences above a private garden court.",
      },
      {
        title: "Courtyard Living",
        caption: "Limestone arcades, slender trees, and a calm water channel at the heart of the community.",
      },
      {
        title: "Sunlit Interiors",
        caption: "Alabaster kitchens, sage accents, and panoramic windows framing the Kabul skyline.",
      },
      {
        title: "The Masterplan",
        caption: "Four communities, one standard: bright, serene, and engineered for generations.",
      },
    ],
  },
  communities: {
    eyebrow: "Communities & Area Map",
    title: "Find your place in Kabul",
    subtitle:
      "Filter by release status or search a serial code. Every pin, price, and residence is verified by our sales desk.",
    filterAll: "All Communities",
    filterActive: "Active · Now Selling",
    filterPreSale: "Pre-Sale Installments",
    filterComing: "Coming Soon · Future",
    filterCompleted: "Completed",
    statusKey: "Status Key",
    searchPlaceholder: "Search serial — e.g. KP-101",
    searchLabel: "Search by serial code",
    mapTitle: "Kabul Communities Map",
    mapHint: "Select a price pin to preview the community",
    serial: "Serial",
    perSqm: "per m²",
    completion: "Construction",
    deed: "Sharia Deed",
    viewProject: "View Residences",
    floors: "Floors",
    noResults: "No communities match your search.",
    selected: "Selected Community",
    priceFrom: "From",
    statusActive: "Active / Now Selling",
    statusPreSale: "Pre-Sale Installments",
    statusComing: "Coming Soon",
    statusCompleted: "Completed",
  },
  floor: {
    eyebrow: "Residence Selector",
    title: "Choose your floor. See your payment.",
    subtitle:
      "Live availability synced with the selected community. Sold-out floors are locked; every available floor includes a sun-facing indicator.",
    selectCommunity: "Community",
    floorGrid: "Floor Availability",
    floor: "Floor",
    available: "Available",
    soldOut: "Sold Out",
    noneAvailable: "All floors in this community are sold out. Please choose another community.",
    sunFacing: "Sun-Facing · آفتاب‌رخ",
    shaded: "Courtyard Aspect",
    area: "Residence Area",
    sqm: "m²",
    pricePerSqm: "Price per m²",
    totalPrice: "Total Price",
    downPayment: "Down Payment",
    duration: "Duration",
    months: "months",
    monthly: "Monthly Installment",
    perMonth: "per month · 0% interest",
    whatsapp: "WhatsApp Sales Desk",
    waMessage:
      "Hello Kabul Plaza, I am interested in {project} ({serial}), Floor {floor}, {area} m². Estimated total {total}. Please share availability.",
    highlights: "Building Highlights",
    h1: "Seismic-code reinforced concrete frame",
    h2: "Double-glazed low-E windows & insulated stone facade",
    h3: "24/7 security, standby power & purified water",
    floorPlan: "Floor plan & payment are estimates; final contract is notarized under Sharia deed.",
  },
  land: {
    eyebrow: "The Dual Land Engine",
    title: "We Buy lands. We Build building.",
    subtitle:
      "Sell your plot for direct cash in 48 hours — or partner through Shareek-Abad and receive a larger, sun-facing share of a finished Kabul Plaza community.",
    buyTab: "We Buy lands",
    buildTab: "We Build building",
    buyTitle: "Transparent 48-hour valuation & cash settlement",
    buyDesc:
      "No brokers, no hidden deductions. Our land committee reviews deed status, frontage, and permitted floors, then issues a written offer.",
    buySteps: [
      {
        title: "1 · Submit plot details",
        desc: "Share area, location, and deed status through the secure form. Your information stays confidential.",
      },
      {
        title: "2 · 48-hour written offer",
        desc: "Our committee verifies documents and presents a transparent cash price with a side-by-side market comparison.",
      },
      {
        title: "3 · Notarized cash settlement",
        desc: "Sign before the notary, receive funds the same day, and hand over with zero brokerage fees.",
      },
    ],
    compareTitle: "The Kabul Plaza cash promise",
    comparePoints: [
      "Written offer within 48 business hours",
      "No brokerage commission or hidden deductions",
      "Same-day settlement after notarized Sharia contract",
      "Confidential handling of family and inherited deeds",
    ],
    buildTitle: "Shareek-Abad · شراکت در ساخت",
    buildDesc:
      "Convert your land into a professionally built community. Choose your frontage tier and see your share of units, buildable area, and added value in real time.",
    plotArea: "Plot Area",
    biswa: "Biswa · بسوه",
    jerib: "Jerib · جریب",
    permittedFloors: "Permitted Floors",
    frontage: "Location & Frontage Tier",
    tierPrime: "Prime Boulevard · 42% / 58%",
    tierMain: "Main Street · 37% / 63%",
    tierSecondary: "Inner Street · 32% / 68%",
    tierNote: "Landowner share / Kabul Plaza share",
    totalBuildable: "Total Buildable Area",
    landownerShare: "Landowner Share",
    estimatedUnits: "Estimated Residences",
    kpShare: "Kabul Plaza Share",
    addedValue: "Added Value vs Raw Cash Sale",
    units: "residences",
    guaranteesTitle: "Four Shareek-Abad Guarantees",
    guarantees: [
      {
        title: "Notarized Sharia Contract",
        desc: "Every partnership is registered before the notary with a verified deed trail.",
      },
      {
        title: "Temporary Family Housing Allowance",
        desc: "A monthly بی‌جاشده allowance while your new residences are under construction.",
      },
      {
        title: "Equal Sun-Facing Floor Split",
        desc: "Floors are divided so both parties receive equitable آفتاب‌رخ frontage.",
      },
      {
        title: "Monthly Engineering Reports",
        desc: "Photo-documented progress, structural tests, and cost reports every month.",
      },
    ],
    formTitle: "Register your land interest",
    formSubtitle:
      "Our land committee responds within one business day. Submissions are protected by validation, rate limiting, and spam screening.",
    programType: "Program",
    buyOption: "We Buy lands",
    buildOption: "We Build building",
    fullName: "Full name",
    phone: "Phone / WhatsApp",
    area: "Plot area (m²)",
    floors: "Permitted floors",
    deedStatus: "Deed status",
    deedSharia: "Verified Sharia deed",
    deedCourt: "Court deed",
    deedPending: "Pending verification",
    deedNone: "No formal deed",
    message: "Location, frontage & notes",
    submit: "Submit to Land Committee",
    sending: "Submitting securely…",
    success: "Registration received. Our land committee will contact you shortly.",
    error: "Please review the highlighted fields and try again.",
    rateLimited: "Too many submissions. Please wait a few minutes and try again.",
    statsTitle: "Live aggregate registrations",
    statsSubtitle: "Anonymous totals · no personal data",
    totalRegistrations: "Total registrations",
    buyRegistrations: "Direct cash sale",
    buildRegistrations: "Shareek-Abad",
    totalArea: "Total registered area",
    statsPrivacy: "Only aggregate totals are public",
    privacy: "Confidential · No brokers · No spam",
    required: "Required",
  },
  gallery: {
    eyebrow: "New Gallery",
    title: "An architectural lookbook",
    subtitle:
      "Daylight studies of our towers, courtyards, residences, and masterplans. Open any frame for full-screen inspection.",
    all: "All Views",
    exteriors: "Exteriors",
    interiors: "Interiors",
    masterplan: "Masterplan",
    open: "Open full screen",
    close: "Close lightbox",
    prev: "Previous image",
    next: "Next image",
    captions: [
      "Kabul Plaza Ansari — south-facing stone and glass",
      "Private garden court with limestone arcades",
      "Sunlit residence with panoramic Kabul views",
      "Masterplan of four connected communities",
      "Travertine fins and frameless glass balconies",
      "Arrival lobby framed in warm stone",
      "Alabaster kitchen with sage accents",
      "Master suite in soft morning light",
      "Aerial study of courtyards and boulevards",
      "Kabul Plaza Ansari — our founding address on 2nd Ansari Street",
      "Kabul Plaza Wazir Akbar Khan — a diplomatic-quarter landmark",
      "Kabul Plaza Karte Parwan — hillside serenity above the city",
      "Kabul Plaza Gulbahar — the twin-tower vision",
    ],
  },
  about: {
    eyebrow: "Meet the Builders",
    title: "Engineering heritage, family accountability",
    body: "Kabul Plaza Construction & Development is a Kabul-rooted builder. Our engineers, architects, and site teams answer to one standard: structures that protect families and appreciate for generations. Every community is built on verified land, documented materials, and a two-year post-handover warranty.",
    statYears: "Years Building in Kabul",
    statFamilies: "Homes Delivered",
    statEngineers: "Engineers & Site Leads",
    standards: [
      {
        title: "Seismic Code Engineering",
        desc: "Reinforced-concrete frames, independent soil studies, and third-party structural review on every tower.",
      },
      {
        title: "2-Year Builder Warranty",
        desc: "90-day, 1-year, and 2-year تعمیر و نگهداری coverage with a documented response desk.",
      },
      {
        title: "On-Time Handover",
        desc: "Monthly engineering reports and phased handover schedules shared with every buyer and landowner.",
      },
    ],
    testimonialsEyebrow: "Verified Voices",
    testimonialsTitle: "Homeowners & landowner partners",
    testimonials: [
      {
        quote:
          "The floor selector and installment schedule matched our notarized contract په دقیقه توګه. Handover was on the promised month.",
        name: "Homeowner · KP-204",
        role: "Wazir Akbar Khan residence",
      },
      {
        quote:
          "Our family land became twelve sun-facing residences. The monthly engineering reports removed every uncertainty.",
        name: "Shareek-Abad Partner · KP-101",
        role: "Landowner, 2nd Ansari Street",
      },
      {
        quote:
          "The 90-day warranty team fixed a چسب درزگیر issue within a week. That follow-through is why we referred two neighbors.",
        name: "Homeowner · KP-309",
        role: "Karte Parwan residence",
      },
    ],
  },
  resources: {
    eyebrow: "Owner & Partner Portals",
    title: "Resources built around your next step",
    subtitle:
      "Request warranty service, register your agency, or book a private site tour — each request is اعتبارسنجی and routed to the right desk.",
    warrantyTab: "Homeowner Warranty",
    realtorTab: "Realtor Portal",
    contactTab: "Contact · Private Tour",
    warrantyTitle: "90-Day / 1-Year / 2-Year تعمیر و نگهداری",
    warrantyDesc:
      "Log a post-پایان قرارداد تعمیر و نگهداری ticket. Our homeowner desk schedules an engineer visit and tracks the fix to completion.",
    term90: "90-Day Care",
    term1y: "1-Year Coverage",
    term2y: "2-Year Structural",
    realtorTitle: "Partner agency registration",
    realtorDesc:
      "Register your agency for protected broker commission, current floorplans, and priority inventory رزرو.",
    contactTitle: "Private site tour & sales desk",
    contactDesc:
      "Visit our head office or reserve a guided tour of any active community. We respond within one business day.",
    headOffice: "Head Office",
    address: "Kabul Plaza, No. 4, 2nd Ansari Street, Kabul, Afghanistan",
    hours: "Saturday – Thursday, 8:00 AM – 6:30 PM",
    phone: "+93 70 777 7677",
    email: "info@kabul-plaza.com",
    whatsapp: "Chat on WhatsApp",
    requestType: "Request type",
    warrantyOption: "Warranty تعمیر و نگهداری ticket",
    realtorOption: "Realtor / agency registration",
    contactOption: "Private tour / general contact",
    fullName: "Full name",
    emailLabel: "Email address",
    phoneLabel: "Phone / WhatsApp",
    agency: "Agency name",
    subject: "Subject",
    message: "How can we help?",
    submit: "Send Secure Request",
    sending: "Sending…",
    success: "Request received. The relevant Kabul Plaza desk will contact you shortly.",
    error: "Please review the form fields and try again.",
    rateLimited: "Too many requests. Please wait a few minutes and try again.",
    privacy: "Your details are encrypted in transit and never shared with brokers.",
    tourNote: "Private tours available Saturday – Thursday, 9:00 AM – 4:00 PM.",
  },
  footer: {
    slogan: "A PLACE FOR BETTER LIVING",
    about:
      "Kabul Plaza Construction & Development — bright, serene residences with verified Sharia deeds and a two-year builder warranty.",
    quickLinks: "Quick Links",
    programs: "Land & Ownership",
    follow: "Follow Kabul Plaza",
    contact: "Contact",
    address: "Head Office: Kabul Plaza, No. 4, 2nd Ansari Street, Kabul, Afghanistan",
    rights: "All rights reserved.",
    built: "Engineered in Kabul · Built for generations",
  },
  faq: {
    eyebrow: "Frequently asked questions",
    title: "Clear answers before you decide",
  },
  common: {
    required: "Required",
    optional: "Optional",
    close: "Close",
    open: "Open",
    loading: "Loading…",
    skipToContent: "Skip to main content",
    skipIntro: "Enter website",
    backToTop: "Back to top",
  },
};

const fa: typeof en = {
  topbar: {
    address: "دفتر مرکزی: کابل پلازا، نمبر ۴، سرک دوم انصاری، کابل، افغانستان",
    phone: "+93 70 777 7677",
    trust: "قباله‌های شرعیه تصدیق‌شده · ۲ سال گارانتي",
    hours: "شنبه الی پنجشنبه، ۸:۰۰ صبح الی ۶:۳۰ عصر",
  },
  weather: {
    location: "کابل، افغانستان",
    now: "اکنون در کابل",
    clear: "آسمان صاف",
    partlyCloudy: "نیمه‌ابری",
    cloudy: "ابری",
    fog: "مه",
    drizzle: "نم‌نم باران",
    rain: "باران",
    snow: "برف",
    showers: "رگبار",
    storm: "طوفان",
    unavailable: "آب‌وهوا در دسترس نیست",
  },
  nav: {
    about: "درباره ما",
    meetBuilders: "آشنایی با سازندگان",
    ourStory: "شرکت ما",
    values: "ارزش‌ها و چشم‌انداز",
    testimonials: "نظرات مشتریان",
    engineering: "استانداردهای انجنیری",
    communities: "شهرک‌ها",
    areaMap: "نقشه منطقه — همه شهرک‌ها",
    resources: "منابع",
    realtor: "همکاران ریلتور",
    homeowner: "گارانتي مالک",
    land: "خرید و ساخت زمین",
    weBuy: "خرید نقدی زمین — ۴۸ ساعته",
    weBuild: "مشارکت در ساخت — شریک‌آباد",
    contact: "تماس با ما",
    menu: "مینو",
    close: "بستن",
    home: "خانه",
    more: "بیشتر",
    gallery: "گالری",
    language: "زبان",
    theme: "تغییر حالت روز و شب",
    themeLight: "حالت روز",
    themeDark: "حالت شب",
  },
  hero: {
    eyebrow: "شرکت ساختمانی و انکشافی کابل پلازا",
    titleA: "مکانی برای",
    titleB: "زندگی بهتر",
    brand: "کابل پلازا",
    subtitle:
      "اقامتگاه‌های آفتابی، قباله‌های شرعیه تصدیق‌شده و تعهد یک سازنده — ساخته‌شده با سنگ تراورتن، شیشه و اعتماد آرام در قلب کابل.",
    ctaGallery: "گالری جدید",
    ctaMap: "خانه — نقشه",
    ctaBuild: "مشارکت در ساخت · شریک‌آباد",
    statCommunities: "شهرک شاخص",
    statWarranty: "گارانتي سازنده",
    statDeeds: "قباله شرعیه تصدیق‌شده",
    yearShort: "سال",
    explore: "مشاهده پروژه",
    prev: "اسلاید قبلی",
    next: "اسلاید بعدی",
    slide: "اسلاید",
    slides: [
      {
        title: "کابل پلازا انصاری",
        caption:
          "نشانی موسس ما در سرک دوم انصاری — اقامتگاه‌های آفتاب‌رخ رو به حویلی باغی خصوصی.",
      },
      {
        title: "زندگی در حویلی",
        caption:
          "طاق‌های سنگی، درختان باریک و کانال آب آرام در قلب شهرک.",
      },
      {
        title: "داخل آفتاب‌گیر",
        caption:
          "آشپزخانه‌های الباستر، لهجه‌های سبز مریم‌گلی و پنجره‌های پانوراما رو به آسمان کابل.",
      },
      {
        title: "مستربلان",
        caption:
          "چهار شهرک، یک استاندارد: روشن، آرام و مهندسی‌شده برای نسل‌ها.",
      },
    ],
  },
  communities: {
    eyebrow: "شهرک‌ها و نقشه منطقه",
    title: "جای خود را در کابل پیدا کنید",
    subtitle:
      "بر اساس وضعیت عرضه فیلتر کنید یا کود سریال را جستجو کنید. هر پین، قیمت و اقامتگاه توسط دسک فروش ما تصدیق می‌شود.",
    filterAll: "همه شهرک‌ها",
    filterActive: "فعال · در حال فروش",
    filterPreSale: "پیش‌فروش اقساطی",
    filterComing: "به‌زودی · آینده",
    filterCompleted: "تکمیل‌شده",
    statusKey: "کلید وضعیت",
    searchPlaceholder: "جستجوی سریال — مثلاً KP-101",
    searchLabel: "جستجو بر اساس کود سریال",
    mapTitle: "نقشه شهرک‌های کابل",
    mapHint: "یک پین قیمت را انتخاب کنید تا شهرک را ببینید",
    serial: "سریال",
    perSqm: "فی م²",
    completion: "ساخت",
    deed: "قباله شرعیه",
    viewProject: "مشاهده اقامتگاه‌ها",
    floors: "طبقات",
    noResults: "هیچ شهرکی با جستجوی شما مطابقت ندارد.",
    selected: "شهرک انتخاب‌شده",
    priceFrom: "شروع از",
    statusActive: "فعال / در حال فروش",
    statusPreSale: "پیش‌فروش اقساطی",
    statusComing: "به‌زودی",
    statusCompleted: "تکمیل‌شده",
  },
  floor: {
    eyebrow: "انتخابگر اقامتگاه",
    title: "طبقه خود را انتخاب کنید. پرداخت خود را ببینید.",
    subtitle:
      "موجودی زنده هماهنگ با شهرک انتخاب‌شده. طبقات فروخته‌شده قفل‌اند؛ هر طبقه موجود نشانگر آفتاب‌رخ دارد.",
    selectCommunity: "شهرک",
    floorGrid: "موجودی طبقات",
    floor: "طبقه",
    available: "موجود",
    soldOut: "فروخته‌شده",
    noneAvailable: "همهٔ طبقات این شهرک فروخته شده‌اند. لطفاً شهرک دیگری انتخاب کنید.",
    sunFacing: "آفتاب‌رخ",
    shaded: "رو به حویلی",
    area: "مساحت اقامتگاه",
    sqm: "م²",
    pricePerSqm: "قیمت هر م²",
    totalPrice: "قیمت مجموعی",
    downPayment: "پیش‌پرداخت",
    duration: "مدت",
    months: "ماه",
    monthly: "قسط ماهانه",
    perMonth: "ماهیانه · صفر درصد سود",
    whatsapp: "دسک فروش واتساپ",
    waMessage:
      "سلام کابل پلازا، به {project} ({serial})، طبقه {floor}، {area} م² علاقه‌مندم. قیمت تخمینی {total}. لطفاً موجودی را شریک کنید.",
    highlights: "ویژگی‌های ساختمان",
    h1: "چارچوب کانکریتی مسلح مطابق کود震‌ای",
    h2: "پنجره‌های دوجداره Low-E و نمای سنگی عایق",
    h3: "امنیت ۲۴/۷، برق اضطراری و آب تصفیه‌شده",
    floorPlan:
      "پلان طبقه و پرداخت تخمینی است؛ قرارداد نهایی با قباله شرعیه نزد محضری ثبت می‌شود.",
  },
  land: {
    eyebrow: "موتور دوگانه زمین",
    title: "زمین می‌خریم. زمین را آباد می‌کنیم.",
    subtitle:
      "پلات خود را در ۴۸ ساعت به فروش نقدی برسانید — یا با شریک‌آباد شریک شوید و سهم بزرگ‌تر و آفتاب‌رخ از یک شهرک آماده کابل پلازا بگیرید.",
    buyTab: "خرید زمین · نقدی مستقیم",
    buildTab: "مشارکت در ساخت · شریک‌آباد",
    buyTitle: "ارزیابی شفاف ۴۸ ساعته و تسویه نقدی",
    buyDesc:
      "بدون دلال، بدون کسر پنهان. کميته زمین ما وضعیت قباله، منظره و طبقات مجاز را بررسی و پیشنهاد کتبی ارائه می‌کند.",
    buySteps: [
      {
        title: "۱ · ثبت مشخصات پلات",
        desc: "مساحت، موقعیت و وضعیت قباله را از طریق فورم امن شریک کنید. معلومات شما محرم می‌ماند.",
      },
      {
        title: "۲ · پیشنهاد کتبی ۴۸ ساعته",
        desc: "کمیته ما اسناد را تصدیق و قیمت نقدی شفاف با مقایسه بازار ارائه می‌کند.",
      },
      {
        title: "۳ · تسویه نقدی محضری",
        desc: "پیش از محضری امضا کنید، وجه را همان روز بگیرید و بدون فیس دلالی تحویل دهید.",
      },
    ],
    compareTitle: "تعهد نقدی کابل پلازا",
    comparePoints: [
      "پیشنهاد کتبی در ظرف ۴۸ ساعت کاری",
      "بدون کميسيون دلالی یا کسر پنهان",
      "تسویه همان روز پس از قرارداد شرعیه محضری",
      "برخورد محرم با قباله‌های خانوادگی و میراثی",
    ],
    buildTitle: "شریک‌آباد · شراکت در ساخت",
    buildDesc:
      "زمین خود را به یک شهرک به‌صورت مسلکی ساخته تبدیل کنید. درجه منظره را انتخاب کنید و سهم خود از واحدها، مساحت قابل ساخت و ارزش افزوده را به‌صورت زنده ببینید.",
    plotArea: "مساحت پلات",
    biswa: "بسوه",
    jerib: "جریب",
    permittedFloors: "طبقات مجاز",
    frontage: "موقعیت و درجه منظره",
    tierPrime: "بولوار درجه یک · ۴۲٪ / ۵۸٪",
    tierMain: "سرک اصلی · ۳۷٪ / ۶۳٪",
    tierSecondary: "سرک داخلی · ۳۲٪ / ۶۸٪",
    tierNote: "سهم مالک زمین / سهم کابل پلازا",
    totalBuildable: "مساحت مجموعی قابل ساخت",
    landownerShare: "سهم مالک زمین",
    estimatedUnits: "اقامتگاه‌های تخمینی",
    kpShare: "سهم کابل پلازا",
    addedValue: "ارزش افزوده نسبت به فروش نقدی خام",
    units: "اقامتگاه",
    guaranteesTitle: "چهار تضمین شریک‌آباد",
    guarantees: [
      {
        title: "قرارداد شرعیه محضری",
        desc: "هر مشارکت پیش از محضری با مسیر قباله تصدیق‌شده ثبت می‌شود.",
      },
      {
        title: "کمک‌هزینه مسکن مؤقت فامیل",
        desc: "کمک ماهانه بی‌جاشده در جریان ساخت اقامتگاه‌های جدید شما.",
      },
      {
        title: "تقسیم مساوی طبقات آفتاب‌رخ",
        desc: "طبقات طوری تقسیم می‌شود که هر دو طرف منظره آفتاب‌رخ مساوی بگیرند.",
      },
      {
        title: "راپورهای ماهانه انجنیری",
        desc: "پیشرفت با عکس، تست‌های ساختاری و راپور مصارف هر ماه.",
      },
    ],
    formTitle: "ثبت علاقه‌مندی زمین",
    formSubtitle:
      "کميته زمین ما در یک روز کاری پاسخ می‌دهد. ثبت‌ها با اعتبارسنجی، محدودیت نرخ و غربال هرزنامه محافظت می‌شوند.",
    programType: "برنامه",
    buyOption: "فروش زمین · نقدی مستقیم",
    buildOption: "مشارکت · شریک‌آباد",
    fullName: "نام کامل",
    phone: "تیلفون / واتساپ",
    area: "مساحت پلات (م²)",
    floors: "طبقات مجاز",
    deedStatus: "وضعیت قباله",
    deedSharia: "قباله شرعیه تصدیق‌شده",
    deedCourt: "قباله محکمه",
    deedPending: "در انتظار تصدیق",
    deedNone: "بدون قباله رسمی",
    message: "موقعیت، منظره و یادداشت‌ها",
    submit: "ارسال به کميته زمین",
    sending: "در حال ارسال امن…",
    success: "ثبت دریافت شد. کميته زمین ما به‌زودی با شما تماس می‌گیرد.",
    error: "لطفاً خانه‌های مشخص‌شده را بررسی و دوباره تلاش کنید.",
    rateLimited: "درخواست‌های زیاد. لطفاً چند دقیقه صبر و دوباره تلاش کنید.",
    statsTitle: "آمار زنده ثبت‌ها",
    statsSubtitle: "مجموع بدون هویت · بدون معلومات شخصی",
    totalRegistrations: "مجموع ثبت‌ها",
    buyRegistrations: "فروش نقدی مستقیم",
    buildRegistrations: "شریک‌آباد",
    totalArea: "مساحت مجموعی ثبت‌شده",
    statsPrivacy: "فقط مجموع‌های بدون هویت عمومی است",
    privacy: "محرم · بدون دلال · بدون هرزنامه",
    required: "ضروری",
  },
  gallery: {
    eyebrow: "گالری جدید",
    title: "یک کتاب معماری",
    subtitle:
      "مطالعات نور روز از برج‌ها، حویلی‌ها، اقامتگاه‌ها و مستربلان‌های ما. هر قاب را برای مشاهده تمام‌صفحه باز کنید.",
    all: "همه نماها",
    exteriors: "نمای بیرونی",
    interiors: "داخل",
    masterplan: "مستربلان",
    open: "باز کردن تمام‌صفحه",
    close: "بستن لایت‌باکس",
    prev: "تصویر قبلی",
    next: "تصویر بعدی",
    captions: [
      "کابل پلازا انصاری — سنگ و شیشه آفتاب‌رخ",
      "حویلی باغی خصوصی با طاق‌های سنگی",
      "اقامتگاه آفتاب‌گیر با نمای پانورامای کابل",
      "مستربلان چهار شهرک متصل",
      "پره‌های تراورتن و بالکن‌های شیشه‌ای بدون فریم",
      "لابی ورودی در قاب سنگ گرم",
      "آشپزخانه الباستر با لهجه‌های سبز مریم‌گلی",
      "سویٹ مستر در نور نرم صبح",
      "مطالعه هوایی حویلی‌ها و بولوارها",
      "کابل پلازا انصاری — نشانی موسس ما در سرک دوم انصاری",
      "کابل پلازا وزیر اکبرخان — نشانه‌ای در محله دیپلوماتیک",
      "کابل پلازا کارته پروان — آرامش کوهپایه‌ای مشرف به شهر",
      "کابل پلازا ګلبهار — رویای برج‌های دوقلو",
    ],
  },
  about: {
    eyebrow: "آشنایی با سازندگان",
    title: "میراث انجنیری، مسئولیت فامیلی",
    body: "شرکت ساختمانی و انکشافی کابل پلازا یک سازنده ریشه‌دار در کابل است. انجنیران، معماران و تیم‌های ساخت ما به یک استاندارد پاسخ می‌دهند: سازه‌هایی که از فامیل‌ها محافظت و برای نسل‌ها ارزش می‌آفرینند. هر شهرک بر زمین تصدیق‌شده، مواد مستند و دو سال گارانتي پس از تحویل ساخته می‌شود.",
    statYears: "سال ساخت در کابل",
    statFamilies: "خانه تحویل‌شده",
    statEngineers: "انجنیر و سرپرست ساخت",
    standards: [
      {
        title: "انجنیری مطابق کود震‌ای",
        desc: "چارچوب‌های کانکریتی مسلح، مطالعات مستقل خاک و بررسی ساختاری شخص ثالث در هر برج.",
      },
      {
        title: "۲ سال گارانتي سازنده",
        desc: "پوشش تعمیر و نگهداری ۹۰ روزه، ۱ ساله و ۲ ساله با دسک پاسخ مستند.",
      },
      {
        title: "تحویل به‌موقع",
        desc: "راپورهای ماهانه انجنیری و تقسیم‌بندی تحویل مرحله‌ای با هر خریدار و مالک زمین شریک می‌شود.",
      },
    ],
    testimonialsEyebrow: "صداهای تصدیق‌شده",
    testimonialsTitle: "مالکان خانه و شریکان زمین",
    testimonials: [
      {
        quote:
          "انتخابگر طبقه و تقسیم‌بندی اقساط دقیقاً با قرارداد محضری ما مطابقت داشت. تحویل در ماه وعده‌داده‌شده انجام شد.",
        name: "مالک خانه · KP-204",
        role: "اقامتگاه وزیر اکبرخان",
      },
      {
        quote:
          "زمین فامیلی ما به دوازده اقامتگاه آفتاب‌رخ تبدیل شد. راپورهای ماهانه انجنیری همه ابهام را از بین برد.",
        name: "شریک شریک‌آباد · KP-101",
        role: "مالک زمین، سرک دوم انصاری",
      },
      {
        quote:
          "تیم گارانتي ۹۰ روزه مشکل چسب درزگیر را در یک هفته حل کرد. همین پیگیری باعث شد دو همسایه را معرفی کنم.",
        name: "مالک خانه · KP-309",
        role: "اقامتگاه کارته پروان",
      },
    ],
  },
  resources: {
    eyebrow: "پورتال‌های مالک و شریک",
    title: "منابعی برای قدم بعدی شما",
    subtitle:
      "درخواست سرویس گارانتي، ثبت آژانس یا رزرو بازدید خصوصی — هر درخواست اعتبارسنجی و به دسک مربوط ارسال می‌شود.",
    warrantyTab: "گارانتي مالک",
    realtorTab: "پورتال ریلتور",
    contactTab: "تماس · بازدید خصوصی",
    warrantyTitle: "تعمیر و نگهداری ۹۰ روزه / ۱ ساله / ۲ ساله",
    warrantyDesc:
      "یک تکت تعمیر و نگهداری پس از پایان قرارداد ثبت کنید. دسک مالکان ما بازدید انجنیر را تقسیم‌بندی و تعمیر را تا تکمیل تعقیب می‌کند.",
    term90: "مراقبت ۹۰ روزه",
    term1y: "پوشش ۱ ساله",
    term2y: "ساختاری ۲ ساله",
    realtorTitle: "ثبت آژانس همکار",
    realtorDesc:
      "آژانس خود را برای کميسيون محافظت‌شده، پلان‌های فعلی و رزرو اولویت‌دار موجودی ثبت کنید.",
    contactTitle: "بازدید خصوصی و دسک فروش",
    contactDesc:
      "از دفتر مرکزی ما دیدن کنید یا یک تور راهنمادار از هر شهرک فعال رزرو کنید. ما در یک روز کاری پاسخ می‌دهیم.",
    headOffice: "دفتر مرکزی",
    address: "کابل پلازا، نمبر ۴، سرک دوم انصاری، کابل، افغانستان",
    hours: "شنبه الی پنجشنبه، ۸:۰۰ صبح الی ۶:۳۰ عصر",
    phone: "+93 70 777 7677",
    email: "info@kabul-plaza.com",
    whatsapp: "گفتگو در واتساپ",
    requestType: "نوع درخواست",
    warrantyOption: "تکت تعمیر و نگهداری گارانتي",
    realtorOption: "ثبت ریلتور / آژانس",
    contactOption: "بازدید خصوصی / تماس عمومی",
    fullName: "نام کامل",
    emailLabel: "آدرس ایمیل",
    phoneLabel: "تیلفون / واتساپ",
    agency: "نام آژانس",
    subject: "موضوع",
    message: "چگونه می‌توانیم کمک کنیم؟",
    submit: "ارسال درخواست امن",
    sending: "در حال ارسال…",
    success: "درخواست دریافت شد. دسک مربوط کابل پلازا به‌زودی با شما تماس می‌گیرد.",
    error: "لطفاً خانه‌های فورم را بررسی و دوباره تلاش کنید.",
    rateLimited: "درخواست‌های زیاد. لطفاً چند دقیقه صبر و دوباره تلاش کنید.",
    privacy: "مشخصات شما در جریان انتقال رمزنگاری و هرگز با دلالان شریک نمی‌شود.",
    tourNote: "بازدیدهای خصوصی شنبه الی پنجشنبه، ۹:۰۰ صبح الی ۴:۰۰ عصر.",
  },
  footer: {
    slogan: "مکانی برای زندگی بهتر",
    about:
      "شرکت ساختمانی و انکشافی کابل پلازا — اقامتگاه‌های روشن و آرام با قباله‌های شرعیه تصدیق‌شده و دو سال گارانتي سازنده.",
    quickLinks: "لینک‌های سریع",
    programs: "زمین و مالکیت",
    follow: "کابل پلازا را دنبال کنید",
    contact: "تماس",
    address: "دفتر مرکزی: کابل پلازا، نمبر ۴، سرک دوم انصاری، کابل، افغانستان",
    rights: "تمام حقوق محفوظ است.",
    built: "مهندسی‌شده در کابل · ساخته‌شده برای نسل‌ها",
  },
  faq: {
    eyebrow: "پرسش‌های متداول",
    title: "پاسخ روشن پیش از تصمیم",
  },
  common: {
    required: "ضروری",
    optional: "اختیاری",
    close: "بستن",
    open: "باز",
    loading: "در حال بارگذاری…",
    skipToContent: "پرش به محتوای اصلی",
    skipIntro: "ورود به وب‌سایت",
    backToTop: "بازگشت به بالا",
  },
};

const ps: typeof en = {
  topbar: {
    address: "مرکزي دفتر: کابل پلازا، نمبر ۴، دوهم انصاري سړک، کابل، افغانستان",
    phone: "+93 70 777 7677",
    trust: "تایید شوې شرعي قبالې · ۲ کاله guarantee",
    hours: "شنبه تر پنجشنبې، د سهار ۸:۰۰ تر ماښام ۶:۳۰",
  },
  weather: {
    location: "کابل، افغانستان",
    now: "اوس په کابل کې",
    clear: "روښانه اسمان",
    partlyCloudy: "نیمه وریځ",
    cloudy: "وریځ",
    fog: " туман",
    drizzle: "واړه باران",
    rain: "باران",
    snow: "واوره",
    showers: "رگبار",
    storm: "طوفان",
    unavailable: "هوا معلومات نشته",
  },
  nav: {
    about: "زموږ په اړه",
    meetBuilders: "جوړونکو سره وګورئ",
    ourStory: "زموږ شرکت",
    values: "ارزښتونه او لید",
    testimonials: "د پیرودونکو نظرونه",
    engineering: "انجینري معیارونه",
    communities: "ښارګوټي",
    areaMap: "د سیمې نقشه — ټول ښارګوټي",
    resources: "سرچینې",
    realtor: "د ریلټر شریکان",
    homeowner: "د مالک guarantee",
    land: "ځمکه پیرود / جوړول",
    weBuy: "نغدي ځمکه پیرود — ۴۸ ساعته",
    weBuild: "د شریک‌آباد مشارکت",
    contact: "اړیکه",
    menu: "مینو",
    close: "بندول",
    home: "کور",
    more: "نور",
    gallery: "ګالري",
    language: "ژبه",
    theme: "د ورځې او شپې حالت بدلول",
    themeLight: "د ورځې حالت",
    themeDark: "د شپې حالت",
  },
  hero: {
    eyebrow: "د کابل پلازا ساختماني او پراختیايي شرکت",
    titleA: "د غوره ژوند",
    titleB: "ځای",
    brand: "کابل پلازا",
    subtitle:
      "لمر وړې اوسېدونکې، تایید شوې شرعي قبالې او د جوړونکي ژمنه — د ټراورټین ډبرو، شیشې او آرام باور سره د کابل په زړه کې.",
    ctaGallery: "نوی ګالری",
    ctaMap: "کور — نقشه",
    ctaBuild: "د شریک‌آباد مشارکت",
    statCommunities: "مخکښ ښارګوټي",
    statWarranty: "د جوړونکي guarantee",
    statDeeds: "تایید شوې شرعي قبالې",
    yearShort: "کاله",
    explore: "پروژه وګورئ",
    prev: "مخکنی سلایډ",
    next: "بل سلایډ",
    slide: "سلایډ",
    slides: [
      {
        title: "کابل پلازا انصاري",
        caption:
          "زموږ بنسټ ایښودونکی پته په دوهم انصاري سړک — د شخصي باغ انګړ د جنوب اړخ ته مخامخ اوسېدونکې.",
      },
      {
        title: "انګړ کې ژوند",
        caption: "د ډبرو طاقونه، نری ونې او د ښارګوټي په زړه کې آرام د اوبو کانال.",
      },
      {
        title: "لمر وړې داخلي",
        caption:
          "الباسټر پخلنځي، د سیج شین ټوټې او د کابل اسمان کرښې ته پانوراما کړکۍ.",
      },
      {
        title: "ماسټر پلان",
        caption:
          "څلور ښارګوټي، یو معیار: روښانه، آرام او د نسلونو لپاره انجینر شوی.",
      },
    ],
  },
  communities: {
    eyebrow: "ښارګوټي او د سیمې نقشه",
    title: "په کابل کې خپل ځای ومومئ",
    subtitle:
      "د خپرولو وضعیت له مخې فلټر کړئ یا سریال کود ولټوئ. هره نښه، بیه او اوسېدونکې زموږ د پلور د میز لخوا تایید کیږي.",
    filterAll: "ټول ښارګوټي",
    filterActive: "فعال · اوس پلورل کیږي",
    filterPreSale: "مخکنۍ قسطي پلور",
    filterComing: "ډیر ژر · راتلونکی",
    filterCompleted: "بشپړ شوی",
    statusKey: "د وضعیت کیلي",
    searchPlaceholder: "سریال ولټوئ — لکه KP-101",
    searchLabel: "د سریال کود له مخې لټون",
    mapTitle: "د کابل ښارګوټو نقشه",
    mapHint: "د بیې نښه وټاکئ ترڅو ښارګوټی مخکتنه وکړئ",
    serial: "سریال",
    perSqm: "فی م²",
    completion: "جوړونه",
    deed: "شرعي قباله",
    viewProject: "اوسېدونکې وګورئ",
    floors: "پوړونه",
    noResults: "ستاسو لټون سره هیڅ ښارګوټی سمون نه خوري.",
    selected: "ټاکل شوی ښارګوټی",
    priceFrom: "پیل له",
    statusActive: "فعال / اوس پلورل کیږي",
    statusPreSale: "مخکنۍ قسطي پلور",
    statusComing: "ډیر ژر",
    statusCompleted: "بشپړ شوی",
  },
  floor: {
    eyebrow: "د اوسېدونکې ټاکونکی",
    title: "خپل پوړ وټاکئ. خپله تادیه وګورئ.",
    subtitle:
      "د ټاکل شوي ښارګوټي سره سمون لرونکی شتون. پلورل شوي پوړونه تړل شوي؛ هر شته پوړ د لمر مخ شاخص لري.",
    selectCommunity: "ښارګوټی",
    floorGrid: "د پوړونو شتون",
    floor: "پوړ",
    available: "شته",
    soldOut: "پلورل شوی",
    noneAvailable: "د دې ښارګوټي ټول پوړونه پلورل شوي دي. مهرباني وکړئ بل ښارګوټی وټاکئ.",
    sunFacing: "لمر ته مخامخ",
    shaded: "انګړ ته مخامخ",
    area: "د اوسېدونکې مساحت",
    sqm: "م²",
    pricePerSqm: "د هر م² بیه",
    totalPrice: "ټوله بیه",
    downPayment: "مخکنۍ تادیه",
    duration: "موده",
    months: "میاشتې",
    monthly: "میاشتنۍ قسط",
    perMonth: "هره میاشت · صفر سلنه سود",
    whatsapp: "د پلور واټساپ میز",
    waMessage:
      "سلام کابل پلازا، زه د {project} ({serial})، پوړ {floor}، {area} م² سره علاقه لرم. اټکل شوې ټوله بیه {total}. مهرباني وکړئ شتون شریک کړئ.",
    highlights: "د ودانۍ ځانګړتیاوې",
    h1: "د زلزلې کود مطابق قوي کانکریټي چوکاټ",
    h2: "دوه ګوني Low-E کړکۍ او د ډبرو عایق مخ",
    h3: "۲۴/۷ امنیت، بیړنی بریښنا او پاکې اوبه",
    floorPlan:
      "د پوړ پلان او تادیه اټکل دی؛ وروستی تړون د شرعي قبالې له مخې نوټری کیږي.",
  },
  land: {
    eyebrow: "دوه ګونی د ځمکې انجن",
    title: "ځمکه پیرو. ځمکه جوړوو.",
    subtitle:
      "خپله ځمکه په ۴۸ ساعتونو کې نغدي وپلورئ — یا د شریک‌آباد له لارې شریک شئ او د کابل پلازا د بشپړ ښارګوټي لویه، لمر ته مخامخ برخه ترلاسه کړئ.",
    buyTab: "ځمکه پیرود · نغدي",
    buildTab: "مشارکت · شریک‌آباد",
    buyTitle: "روڼ ۴۸ ساعته ارزونه او نغدي تسویه",
    buyDesc:
      "بې دلاله، بې پټ کسر. زموږ د ځمکې کمیټه د قبالې وضعیت، مخ او مجاز پوړونه ګوري او لیکلی وړاندیز ورکوي.",
    buySteps: [
      {
        title: "۱ · د ځمکې مشخصات وسپارئ",
        desc: "مساحت، موقعیت او د قبالې وضعیت د خوندي فورمې له لارې شریک کړئ. ستاسو معلومات محرم پاتې کیږي.",
      },
      {
        title: "۲ · ۴۸ ساعته لیکلی وړاندیز",
        desc: "زموږ کمیټه اسناد تاییدوي او د بازار پرتله سره روڼ نغدي بیه وړاندې کوي.",
      },
      {
        title: "۳ · نوټری نغدي تسویه",
        desc: "د نوټر په مخ کې لاسلیک کړئ، پیسې په هماغه ورځ ترلاسه کړئ او بې د دلال فیس وسپارئ.",
      },
    ],
    compareTitle: "د کابل پلازا نغدي ژمنه",
    comparePoints: [
      "په ۴۸ کاری ساعتونو کې لیکلی وړاندیز",
      "بې د دلال کمیشن یا پټ کسر",
      "د شرعي نوټري تړون وروسته په هماغه ورځتسویه",
      "د کورنۍ او میراث قبالو سره محرم چلند",
    ],
    buildTitle: "شریک‌آباد · د جوړولو مشارکت",
    buildDesc:
      "خپله ځمکه یو مسلکي جوړ شوي ښارګوټي ته بدله کړئ. د مخ درجه وټاکئ او د واحدونو، جوړیدونکې مساحت او ارزښت اضافه خپله برخه ژوندۍ وګورئ.",
    plotArea: "د ځمکې مساحت",
    biswa: "بسوه",
    jerib: "جریب",
    permittedFloors: "مجاز پوړونه",
    frontage: "موقعیت او د مخ درجه",
    tierPrime: "لومړی بولوار · ۴۲٪ / ۵۸٪",
    tierMain: "اصلي سړک · ۳۷٪ / ۶۳٪",
    tierSecondary: "داخلي سړک · ۳۲٪ / ۶۸٪",
    tierNote: "د ځمکې مالک برخه / د کابل پلازا برخه",
    totalBuildable: "ټول جوړیدونکی مساحت",
    landownerShare: "د ځمکې مالک برخه",
    estimatedUnits: "اټکل شوې اوسېدونکې",
    kpShare: "د کابل پلازا برخه",
    addedValue: "د خام نغدي پلور په پرتله اضافه ارزښت",
    units: "اوسېدونکې",
    guaranteesTitle: "د شریک‌آباد څلور ضمانتونه",
    guarantees: [
      {
        title: "نوټری شوی شرعي تړون",
        desc: "هره مشارکت د تایید شوي قبالې لار سره د نوټر په مخ کې ثبت کیږي.",
      },
      {
        title: "د کورنۍ لنډمهاله کور ভাতা",
        desc: "ستاسو د نوو اوسېدونکو د جوړېدو پر مهال میاشتنۍ بې ځایه کیدو ভাতা.",
      },
      {
        title: "د لمر مخامخ پوړونو مساوي وېش",
        desc: "پوړونه داسې وېشل کیږي چې دواړه خواوې مساوي لمر مخ ترلاسه کوي.",
      },
      {
        title: "میاشتنۍ انجینري راپورونه",
        desc: "د پرمختګ عکسونه، ساختماني ازموینې او د لګښت راپورونه هره میاشت.",
      },
    ],
    formTitle: "د ځمکې علاقه ثبت کړئ",
    formSubtitle:
      "زموږ د ځمکې کمیټه په یوه کاری ورځ کې ځواب درکوي. سپارنې د تایید، نرخ محدودیت او سپم فلټر لخوا خوندي دي.",
    programType: "پروګرام",
    buyOption: "ځمکه پلور · نغدي",
    buildOption: "مشارکت · شریک‌آباد",
    fullName: "بشپړ نوم",
    phone: "تیلیفون / واټساپ",
    area: "د ځمکې مساحت (م²)",
    floors: "مجاز پوړونه",
    deedStatus: "د قبالې وضعیت",
    deedSharia: "تایید شوې شرعي قباله",
    deedCourt: "د محکمې قباله",
    deedPending: "د تایید په تمه",
    deedNone: "بې رسمي قبالې",
    message: "موقعیت، مخ او یادونې",
    submit: "د ځمکې کمیټې ته وسپارئ",
    sending: "په خوندي توګه سپارل کیږي…",
    success: "ثبت ترلاسه شو. زموږ د ځمکې کمیټه به ډیر ژر درسره اړیکه ونیسي.",
    error: "مهرباني وکړئ نښه شوي ساحې وګورئ او بیا هڅه وکړئ.",
    rateLimited: "ډېرې سپارنې. مهرباني وکړئ څو دقیقې صبر وکړئ.",
    statsTitle: "د ثبتونو ژوندۍ شمېرنې",
    statsSubtitle: "بې نومه مجموعې · بې شخصي معلوماتو",
    totalRegistrations: "ټول ثبتونه",
    buyRegistrations: "مستقیم نغدي پلور",
    buildRegistrations: "شریک‌آباد",
    totalArea: "ټوله ثبت شوې مساحت",
    statsPrivacy: "یوازې بې نومه مجموعې عامې دي",
    privacy: "محرم · بې دلال · بې سپم",
    required: "اړین",
  },
  gallery: {
    eyebrow: "نوی ګالری",
    title: "د معمارۍ کتاب",
    subtitle:
      "زموږ د برجونو، انګړونو، اوسېدونکو او ماسټر پلانونو د ورځې رڼا مطالعات. هر چوکاټ د بشپړ سکرین کتلو لپاره خلاص کړئ.",
    all: "ټول لیدونه",
    exteriors: "بهرني مخونه",
    interiors: "داخلي",
    masterplan: "ماسټر پلان",
    open: "بشپړ سکرین خلاص کړئ",
    close: "لائٹ باکس بند کړئ",
    prev: "مخکنی انځور",
    next: "بل انځور",
    captions: [
      "کابل پلازا انصاري — لمر ته مخامخ ډبرې او شیشې",
      "د ډبرو طاقونو سره شخصي باغ انګړ",
      "د کابل پانوراما لید سره لمر وړې اوسېدونکې",
      "د څلورو نښلول شویو ښارګوټو ماسټر پلان",
      "ټراورټین پاڼې او بې چوکاټه شیشې بالکوني",
      "د ګرمې ډبرې په چوکاټ کې د ننوتلو لابي",
      "د سیج شین ټوټو سره الباسټر پخلنځی",
      "د سهار نرمې رڼا کې ماسټر سویټ",
      "د انګړونو او بولوارونو هوایی مطالعه",
      "کابل پلازا انصاري — زموږ بنسټ ایښودونکې پته په دوهم انصاري سړک",
      "کابل پلازا وزیر اکبرخان — د ډیپلوماټیکې سیمې نښه",
      "کابل پلازا کارته پروان — د ښار پاسه د غره لمنې آرامي",
      "کابل پلازا ګلبهار — د دوه برجونو لید",
    ],
  },
  about: {
    eyebrow: "جوړونکو سره وګورئ",
    title: "انجینري میراث، کورنۍ مسؤولیت",
    body: "د کابل پلازا ساختماني او پراختیايي شرکت په کابل کې ریښې لرونکی جوړونکی دی. زموږ انجینران، معماران او د جوړولو ټیمونه یو معیار ته ځواب وايي: هغه جوړښتونه چې د کورنیو ساتنه کوي او د نسلونو لپاره ارزښت پیدا کوي. هر ښارګوټی په تایید شوې ځمکه، مستند موادو او د سپارلو وروسته دوه کاله guarantee جوړیږي.",
    statYears: "په کابل کې د جوړولو کلونه",
    statFamilies: "سپارل شوي کورونه",
    statEngineers: "انجینران او د جوړولو مشران",
    standards: [
      {
        title: "د زلزلې کود انجینري",
        desc: "قوي کانکریټي چوکاټونه، خپلواکې د خاورې زده کړې او په هر برج کې د دریمې ډلې ساختماني بیاکتنه.",
      },
      {
        title: "۲ کاله د جوړونکي guarantee",
        desc: "۹۰ ورځې، ۱ کال او ۲ کاله د ساتنې پوښښ د مستند ځواب میز سره.",
      },
      {
        title: "پر وخت سپارل",
        desc: "میاشتنۍ انجینري راپورونه او د هر پیرودونکي او ځمکې مالک سره د پړاو په پړاو سپارلو مهالویش.",
      },
    ],
    testimonialsEyebrow: "تایید شوي غږونه",
    testimonialsTitle: "د کورونو مالکان او د ځمکې شریکان",
    testimonials: [
      {
        quote:
          "د پوړ ټاکونکی او د قسط مهالویش زموږ له نوټري تړون سره په دقیقه توګه سمون درلود. سپارل د ژمنې میاشت کې وشو.",
        name: "د کور مالک · KP-204",
        role: "د وزیر اکبرخان اوسېدونکې",
      },
      {
        quote:
          "زموږ کورنۍ ځمکه دولس لمر ته مخامخ اوسېدونکې شوه. میاشتنیو انجینري راپورونو ټولې ناڅرګندتیاوې لرې کړې.",
        name: "د شریک‌آباد شریک · KP-101",
        role: "د ځمکې مالک، دوهم انصاري سړک",
      },
      {
        quote:
          "د ۹۰ ورځو guarantee ټیم د سیلنټ ستونزه په یوه اونۍ کې حل کړه. همدې تعقیب ته دوه ګاونډیان معرفي کړل.",
        name: "د کور مالک · KP-309",
        role: "د کارته پروان اوسېدونکې",
      },
    ],
  },
  resources: {
    eyebrow: "د مالک او شریک پورټلونه",
    title: "ستاسو د بل ګام لپاره سرچینې",
    subtitle:
      "د guarantee خدمت غوښتنه، خپله ایجنسي ثبت کړئ یا شخصي سفر ریزرو کړئ — هره غوښتنه تایید او سم میز ته لیږل کیږي.",
    warrantyTab: "د مالک guarantee",
    realtorTab: "د ریلټر پورټل",
    contactTab: "اړیکه · شخصي سفر",
    warrantyTitle: "۹۰ ورځې / ۱ کال / ۲ کاله ساتنه",
    warrantyDesc:
      "د تړون وروسته د ساتنې ټیکټ ثبت کړئ. زموږ د مالکانو میز د انجینر لیدنه مهالویش کوي او سمون تعقیبوي.",
    term90: "۹۰ ورځې پاملرنه",
    term1y: "۱ کال پوښښ",
    term2y: "۲ کاله ساختماني",
    realtorTitle: "د شریکه ایجنسي ثبت",
    realtorDesc:
      "خپله ایجنسي د خوندي کمیشن، اوسنیو پوړ پلانونو او لومړیتوب لرونکو ریزرو لپاره ثبت کړئ.",
    contactTitle: "شخصي سفر او د پلور میز",
    contactDesc:
      "زموږ مرکزي دفتر ته راشئ یا د هر فعال ښارګوټي لارښود سفر ریزرو کړئ. موږ په یوه کاری ورځ کې ځواب درکوو.",
    headOffice: "مرکزي دفتر",
    address: "کابل پلازا، نمبر ۴، دوهم انصاري سړک، کابل، افغانستان",
    hours: "شنبه تر پنجشنبې، د سهار ۸:۰۰ تر ماښام ۶:۳۰",
    phone: "+93 70 777 7677",
    email: "info@kabul-plaza.com",
    whatsapp: "په واټساپ خبرې وکړئ",
    requestType: "د غوښتنې ډول",
    warrantyOption: "د guarantee ساتنې ټیکټ",
    realtorOption: "د ریلټر / ایجنسي ثبت",
    contactOption: "شخصي سفر / عمومي اړیکه",
    fullName: "بشپړ نوم",
    emailLabel: "بریښنالیک پته",
    phoneLabel: "تیلیفون / واټساپ",
    agency: "د ایجنسي نوم",
    subject: "موضوع",
    message: "څنګه مرسته وکړو؟",
    submit: "خوندي غوښتنه ولېږئ",
    sending: "لېږل کیږي…",
    success: "غوښتنه ترلاسه شوه. د کابل پلازا اړوند میز به ډیر ژر درسره اړیکه ونیسي.",
    error: "مهرباني وکړئ د فورمې ساحې وګورئ او بیا هڅه وکړئ.",
    rateLimited: "ډېرې غوښتنې. مهرباني وکړئ څو دقیقې صبر وکړئ.",
    privacy: "ستاسو معلومات د لېږد پر مهال کوډ کیږي او هیڅکله له دلالانو سره نه شریک کیږي.",
    tourNote: "شخصي سفرونه شنبه تر پنجشنبې، د سهار ۹:۰۰ تر ماسپښین ۴:۰۰.",
  },
  footer: {
    slogan: "د غوره ژوند ځای",
    about:
      "د کابل پلازا ساختماني او پراختیايي شرکت — روښانه او آرام اوسېدونکې د تایید شویو شرعي قبالو او دوه کاله guarantee سره.",
    quickLinks: "چټک لینکونه",
    programs: "ځمکه او مالکیت",
    follow: "کابل پلازا تعقیب کړئ",
    contact: "اړیکه",
    address: "مرکزي دفتر: کابل پلازا، نمبر ۴، دوهم انصاري سړک، کابل، افغانستان",
    rights: "ټول حقوق خوندي دي.",
    built: "په کابل کې انجینر شوی · د نسلونو لپاره جوړ",
  },
  faq: {
    eyebrow: "ډېرې پوښتل کېدونکې پوښتنې",
    title: "د پرېکړې مخکې روښانه ځوابونه",
  },
  common: {
    required: "اړین",
    optional: "اختیاري",
    close: "بندول",
    open: "خلاص",
    loading: "بارېږي…",
    skipToContent: "اصلي مینځپانګې ته لاړ شئ",
    skipIntro: "وېبپاڼې ته ننوتل",
    backToTop: "بېرته سر ته",
  },
};

const dictionaries: Record<Lang, typeof en> = { en, fa, ps };

type Path<T> = T extends readonly unknown[]
  ? never
  : T extends object
    ? {
        [K in keyof T & string]: T[K] extends readonly unknown[]
          ? K
          : T[K] extends object
            ? K | `${K}.${Path<T[K]>}`
            : K;
      }[keyof T & string]
    : never;

export type TranslationKey = Path<typeof en>;

interface LanguageContextValue {
  lang: Lang;
  dir: "rtl" | "ltr";
  languages: typeof LANGS;
  setLang: (lang: Lang) => void;
  t: (key: TranslationKey) => string;
  ta: <T,>(key: TranslationKey) => T;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function resolve(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, part) => {
    if (acc && typeof acc === "object" && part in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
}

export function LanguageProvider({
  children,
  initialLang = "en",
  enabledLocales,
}: {
  children: ReactNode;
  initialLang?: Lang;
  enabledLocales?: Lang[];
}) {
  const enabled = useMemo<Lang[]>(() => {
    const valid = (enabledLocales ?? ["fa", "en", "ps"]).filter(
      (code): code is Lang => code === "fa" || code === "en" || code === "ps",
    );
    return valid.length ? [...new Set(valid)] : ["fa"];
  }, [enabledLocales]);
  const initial = enabled.includes(initialLang) ? initialLang : enabled[0];
  const [lang, setLangState] = useState<Lang>(initial);
  const languages = useMemo(
    () => LANGS.filter((item) => enabled.includes(item.code)),
    [enabled],
  );

  useEffect(() => {
    const saved = window.localStorage.getItem("kp-lang") as Lang | null;
    if (!saved || !dictionaries[saved] || !enabled.includes(saved)) return;
    const frame = window.requestAnimationFrame(() => setLangState(saved));
    return () => window.cancelAnimationFrame(frame);
  }, [enabled]);

  const setLang = useCallback((next: Lang) => {
    if (!enabled.includes(next)) return;
    setLangState(next);
    window.localStorage.setItem("kp-lang", next);
  }, [enabled]);

  const dir = lang === "en" ? "ltr" : "rtl";

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const value = useMemo<LanguageContextValue>(() => {
    const dict = dictionaries[lang];
    return {
      lang,
      dir,
      languages,
      setLang,
      t: (key) => {
        const hit = resolve(dict, key);
        if (typeof hit === "string") return hit;
        const fallback = resolve(dictionaries.en, key);
        return typeof fallback === "string" ? fallback : key;
      },
      ta: <T,>(key: TranslationKey): T => {
        const hit = resolve(dict, key);
        return (hit ?? resolve(dictionaries.en, key)) as T;
      },
    };
  }, [lang, dir, languages, setLang]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useI18n must be used within LanguageProvider");
  return ctx;
}