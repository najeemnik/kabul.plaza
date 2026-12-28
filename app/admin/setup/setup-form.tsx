"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";

export default function SetupForm() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get("password") !== data.get("confirm")) { setMessage("دو رمز یکسان نیستند."); return; }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ setupKey: data.get("setupKey"), email: data.get("email"), password: data.get("password") }) });
      if (response.ok) { form.reset(); setDone(true); }
      else if (response.status === 409) setMessage("راه‌اندازی قبلاً انجام شده یا حساب مدیر وجود دارد. از صفحهٔ ورود استفاده کنید.");
      else if (response.status === 403) setMessage("کلید راه‌اندازی نادرست است یا این امکان غیرفعال شده است.");
      else if (response.status === 400) setMessage("ایمیل و رمز را بررسی کنید؛ رمز باید حداقل ۱۲ کاراکتر، شامل حرف انگلیسی و عدد و حداکثر ۷۲ بایت باشد.");
      else setMessage("راه‌اندازی در دسترس نیست. اتصال دیتابیس، migration و تنظیمات Netlify را بررسی کنید.");
    } catch { setMessage("خطای ارتباط. دوباره تلاش کنید."); }
    finally { setBusy(false); }
  }
  return <main dir="rtl" className="min-h-screen bg-[#f8f6f1] px-5 py-16 text-slate-800"><div className="mx-auto max-w-md rounded-2xl bg-white p-7 shadow-lg"><h1 className="text-2xl font-bold">ساخت اولین حساب مدیر</h1><p className="mt-3 text-sm leading-7">این صفحه فقط برای راه‌اندازی اولیه است. کلید خصوصی را در Netlify تنظیم کنید و پس از ساخت حساب آن را حذف کنید.</p>{done ? <p role="status" className="mt-5">حساب ساخته شد. اکنون از <Link className="text-emerald-700 underline" href="/admin/login">صفحهٔ ورود</Link> وارد شوید.</p> : <form onSubmit={submit} className="mt-6 space-y-4">{[["setupKey","کلید راه‌اندازی","password"],["email","ایمیل مدیر","email"],["password","رمز مدیر","password"],["confirm","تکرار رمز","password"]].map(([name,label,type]) => <label key={name} className="block text-sm font-semibold">{label}<input required name={name} type={type} dir="ltr" autoComplete={name === "email" ? "username" : "off"} maxLength={name === "setupKey" ? 256 : 200} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label>)}<p className="text-xs leading-6">رمز حداقل ۱۲ کاراکتر با حروف انگلیسی و عدد، و حداکثر ۷۲ بایت باشد.</p><button disabled={busy} className="rounded-lg bg-emerald-800 px-5 py-3 text-white disabled:opacity-50">{busy ? "در حال ساخت..." : "ساخت حساب مدیر"}</button></form>}{message && <p role="alert" className="mt-4 text-sm text-red-700">{message}</p>}</div></main>;
}
