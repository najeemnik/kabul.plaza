/** Presentation-only translations; report filters and API values remain stable. */
type Locale = "en" | "fa" | "ps";
const labels: Record<Locale, Record<string, string>> = {
  en: { count: "Records", amount: "Recorded sales amount", averageProgress: "Average progress", available: "Available", reserved: "Reserved", sold: "Sold", active: "Active", presale: "Pre-sale", completed: "Completed", soon: "Coming soon", new: "New", contacted: "Contacted", in_progress: "In progress", rejected: "Rejected", apartment_purchase: "Apartment purchase", land_purchase: "Land purchase", partnership: "Partnership", contact: "Contact", visit: "Visit", cooperation: "Cooperation", warranty: "Warranty", other: "Other" },
  fa: { count: "رکوردها", amount: "مبلغ ثبت‌شده فروش", averageProgress: "میانگین پیشرفت", available: "موجود", reserved: "رزروشده", sold: "فروخته‌شده", active: "فعال", presale: "پیش‌فروش", completed: "تکمیل‌شده", soon: "به‌زودی", new: "جدید", contacted: "تماس گرفته شد", in_progress: "در جریان", rejected: "ردشده", apartment_purchase: "خرید آپارتمان", land_purchase: "خرید زمین", partnership: "مشارکت", contact: "تماس", visit: "بازدید", cooperation: "همکاری", warranty: "ضمانت", other: "سایر" },
  ps: { count: "ریکارډونه", amount: "د پلور ثبت شوې اندازه", averageProgress: "منځنی پرمختګ", available: "شته", reserved: "رزرو شوی", sold: "پلورل شوی", active: "فعال", presale: "مخکنۍ پلور", completed: "بشپړ شوی", soon: "ډېر ژر", new: "نوې", contacted: "اړیکه نیول شوې", in_progress: "په جریان کې", rejected: "رد شوې", apartment_purchase: "د اپارتمان پیرود", land_purchase: "د ځمکې پیرود", partnership: "ملګرتیا", contact: "اړیکه", visit: "کتنه", cooperation: "همکاري", warranty: "ضمانت", other: "نور" },
};
export function reportLabel(value: string, locale: Locale): string {
  return labels[locale][value] ?? value;
}
