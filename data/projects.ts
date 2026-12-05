import type { GalleryMedia } from "@/lib/gallery-types";
export type Lang = "fa" | "en" | "ps";
export type ProjectStatus = "active" | "pre_sale" | "coming_soon" | "completed";

export interface Project {
  id: string;
  serial: string;
  slug?: string;
  name: Record<Lang, string>;
  location: Record<Lang, string>;
  status: ProjectStatus;
  pricePerSqm: number;
  completion: number;
  floors: number;
  soldOutFloors: number[];
  sunFacing: boolean;
  image: string;
  gallery: string[];
  media?: GalleryMedia[];
  coordinates?: { latitude: number; longitude: number } | null;
  district?: Record<Lang, string>;
  deed: Record<Lang, string>;
  tagline: Record<Lang, string>;
  description?: Record<Lang, string>;
}

export const projects: Project[] = [
  {
    id: "kp-101",
    serial: "KP-101",
    name: {
      fa: "کابل پلازا انصاری",
      en: "Kabul Plaza Ansari",
      ps: "کابل پلازا انصاري",
    },
    location: {
      fa: "سرک دوم انصاری، کابل",
      en: "2nd Ansari Street, Kabul",
      ps: "دوهم انصاري سړک، کابل",
    },
    status: "active",
    pricePerSqm: 1250,
    completion: 78,
    floors: 14,
    soldOutFloors: [1, 2, 3, 4, 9],
    sunFacing: true,
    image: "/images/community-ansari.jpg",
    gallery: [
      "/images/community-ansari.jpg",
      "/images/hero-courtyard.jpg",
      "/images/hero-residence.jpg",
    ],
    deed: {
      fa: "قباله شرعیه",
      en: "Sharia Deed",
      ps: "شرعي قباله",
    },
    tagline: {
      fa: "اقامت لوکس در قلب شهر، با نورگیر جنوبی و محوطه‌سازی خصوصی.",
      en: "Boutique residences on our founding avenue with south-facing light.",
      ps: "د ښار په زړه کې آرام اوسېدل، د جنوب لور ته مخامخ او شخصي انګړ.",
    },
  },
  {
    id: "kp-204",
    serial: "KP-204",
    name: {
      fa: "کابل پلازا وزیر اکبرخان",
      en: "Kabul Plaza Wazir Akbar Khan",
      ps: "کابل پلازا وزیر اکبرخان",
    },
    location: {
      fa: "وزیر اکبرخان، کابل",
      en: "Wazir Akbar Khan, Kabul",
      ps: "وزیر اکبرخان، کابل",
    },
    status: "active",
    pricePerSqm: 1480,
    completion: 62,
    floors: 14,
    soldOutFloors: [1, 2, 5, 6, 7, 8, 12],
    sunFacing: true,
    image: "/images/community-wazir.jpg",
    gallery: [
      "/images/community-wazir.jpg",
      "/images/hero-tower.jpg",
      "/images/hero-masterplan.jpg",
    ],
    deed: {
      fa: "قباله شرعیه",
      en: "Sharia Deed",
      ps: "شرعي قباله",
    },
    tagline: {
      fa: "برج سنگ و شیشه در محله معتبر دیپلوماتیک.",
      en: "A stone-and-glass landmark in the diplomatic quarter.",
      ps: "د ډیپلوماټیکې سیمې د ډبرو او شیشې نښه.",
    },
  },
  {
    id: "kp-309",
    serial: "KP-309",
    name: {
      fa: "کابل پلازا کارته پروان",
      en: "Kabul Plaza Karte Parwan",
      ps: "کابل پلازا کارته پروان",
    },
    location: {
      fa: "کارته پروان، کابل",
      en: "Karte Parwan, Kabul",
      ps: "کارته پروان، کابل",
    },
    status: "pre_sale",
    pricePerSqm: 980,
    completion: 24,
    floors: 10,
    soldOutFloors: [1, 2],
    sunFacing: false,
    image: "/images/community-karte.jpg",
    gallery: [
      "/images/community-karte.jpg",
      "/images/hero-courtyard.jpg",
      "/images/hero-residence.jpg",
    ],
    deed: {
      fa: "قباله شرعیه",
      en: "Sharia Deed",
      ps: "شرعي قباله",
    },
    tagline: {
      fa: "پیش‌فروش اقساطی صفر درصد با تضمین تحویل مرحله‌ای.",
      en: "Zero-percent installment pre-sale with phased handover guarantee.",
      ps: "د صفر سلنې قسطي مخکنۍ پلور، د پړاو په پړاو د سپارلو تضمین سره.",
    },
  },
  {
    id: "kp-415",
    serial: "KP-415",
    name: {
      fa: "کابل پلازا gulbahar",
      en: "Kabul Plaza Gulbahar",
      ps: "کابل پلازا ګلبهار",
    },
    location: {
      fa: "شهرک gulbahar، کابل",
      en: "Gulbahar Center, Kabul",
      ps: "ګلبهار مرکز، کابل",
    },
    status: "coming_soon",
    pricePerSqm: 1650,
    completion: 8,
    floors: 18,
    soldOutFloors: [],
    sunFacing: true,
    image: "/images/community-gul.jpg",
    gallery: [
      "/images/community-gul.jpg",
      "/images/hero-masterplan.jpg",
      "/images/hero-tower.jpg",
    ],
    deed: {
      fa: "قباله شرعیه",
      en: "Sharia Deed",
      ps: "شرعي قباله",
    },
    tagline: {
      fa: "برج‌های دوقلوی آینده با پل آسمانی و لانج اختصاصی ساکنان.",
      en: "Future twin towers with a sky bridge and residents' lounge.",
      ps: "د راتلونکو دوه برجونو د آسماني پل او د اوسېدونکو لونج سره.",
    },
  },
];

export function getProject(id: string): Project {
  return projects.find((p) => p.id === id) ?? projects[0];
}

export function formatNumber(value: number, lang: Lang, digits = 0): string {
  const locale = lang === "en" ? "en-US" : lang === "ps" ? "ps-AF" : "fa-AF";
  try {
    return new Intl.NumberFormat(locale, {
      maximumFractionDigits: digits,
    }).format(value);
  } catch {
    return new Intl.NumberFormat("en-US", {
      maximumFractionDigits: digits,
    }).format(value);
  }
}