"use client";

import { SectionBackground } from "./section-background";

import { useState, type FormEvent } from "react";
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileCheck2,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUI, type ResourceTab } from "@/lib/ui-context";
import {
  telHref,
  useSiteContact,
  whatsappHref,
} from "@/lib/site-content";
import {
  Button,
  Card,
  FieldLabel,
  Reveal,
  SectionHeading,
  inputClasses,
  cn,
} from "./ui";

interface PortalFormState {
  fullName: string;
  email: string;
  phone: string;
  agency: string;
  subject: string;
  message: string;
  website: string;
}

const initialForm: PortalFormState = {
  fullName: "",
  email: "",
  phone: "",
  agency: "",
  subject: "",
  message: "",
  website: "",
};

export function Resources() {
  const { t, lang } = useI18n();
  const { resourceTab, setResourceTab } = useUI();
  const contact = useSiteContact();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const phone = contact.phone || t("topbar.phone");
  const email = contact.email || "info@kabul-plaza.com";
  const address = contact.address || t("resources.address");
  const hours = contact.hours || t("resources.hours");
  const [warrantyTerm, setWarrantyTerm] = useState<"90d" | "1y" | "2y">("1y");
  const [form, setForm] = useState<PortalFormState>(initialForm);
  const [errors, setErrors] = useState<Partial<Record<keyof PortalFormState, boolean>>>(
    {},
  );
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error" | "rate">(
    "idle",
  );

  const tabs: { id: ResourceTab; label: string; icon: typeof ShieldCheck }[] = [
    { id: "warranty", label: t("resources.warrantyTab"), icon: ShieldCheck },
    { id: "realtor", label: t("resources.realtorTab"), icon: Users },
    { id: "contact", label: t("resources.contactTab"), icon: MapPin },
  ];

  const update = <K extends keyof PortalFormState>(
    key: K,
    value: PortalFormState[K],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: false }));
  };

  const validate = () => {
    const next: Partial<Record<keyof PortalFormState, boolean>> = {};
    if (form.fullName.trim().length < 2) next.fullName = true;
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      next.email = true;
    }
    if (form.phone && !/^[+0-9()\s-]{6,30}$/.test(form.phone.trim())) {
      next.phone = true;
    }
    if (resourceTab === "realtor" && form.agency.trim().length < 2) next.agency = true;
    if (form.message.trim().length < 5) next.message = true;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validate()) {
      setStatus("error");
      return;
    }
    setStatus("sending");
    try {
      const response = await fetch("/api/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType: resourceTab,
          fullName: form.fullName,
          email: form.email,
          phone: form.phone,
          agency: form.agency,
          subject: form.subject,
          warrantyTerm: resourceTab === "warranty" ? warrantyTerm : null,
          message: form.message,
          locale: lang,
          website: form.website,
        }),
      });
      if (response.status === 429) {
        setStatus("rate");
        return;
      }
      if (!response.ok) {
        setStatus("error");
        return;
      }
      setStatus("success");
      setForm(initialForm);
      setErrors({});
    } catch {
      setStatus("error");
    }
  };

  const tabContent = {
    warranty: {
      title: t("resources.warrantyTitle"),
      desc: t("resources.warrantyDesc"),
    },
    realtor: {
      title: t("resources.realtorTitle"),
      desc: t("resources.realtorDesc"),
    },
    contact: {
      title: t("resources.contactTitle"),
      desc: t("resources.contactDesc"),
    },
  }[resourceTab];

  return (
    <section id="resources" className="kp-section-with-background bg-canvas py-20 md:py-28" aria-labelledby="resources-title" tabIndex={-1}>
      <SectionBackground section="resources" />
      <div className="kp-container">
        <Reveal>
          <SectionHeading
            eyebrow={t("resources.eyebrow")}
            title={t("resources.title")}
            subtitle={t("resources.subtitle")}
            titleId="resources-title"
          />
        </Reveal>

        <Reveal delay={80}>
          <div
            className="mt-10 inline-flex w-full max-w-3xl flex-col rounded-3xl border border-card-border bg-white p-1.5 shadow-sm sm:flex-row sm:rounded-full"
            role="tablist"
            aria-label={t("resources.eyebrow")}
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={resourceTab === tab.id}
                  onClick={() => {
                    setResourceTab(tab.id);
                    setStatus("idle");
                  }}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold transition-all duration-300 sm:rounded-full sm:text-sm",
                    resourceTab === tab.id
                      ? "bg-slate-brand text-white shadow-sm"
                      : "text-ink-secondary hover:bg-sage-surface hover:text-slate-brand",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </Reveal>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <Reveal className="lg:col-span-5">
            <div className="space-y-5">
              <Card className="p-7 md:p-8">
                <h3 className="font-display text-xl text-slate-brand md:text-2xl">
                  {tabContent.title}
                </h3>
                <p className="mt-3 text-xs leading-7 text-ink-secondary">
                  {tabContent.desc}
                </p>

                {resourceTab === "warranty" ? (
                  <div className="mt-6 space-y-3" role="radiogroup" aria-label={t("resources.warrantyTitle")}>
                    {([
                      { id: "90d", label: t("resources.term90") },
                      { id: "1y", label: t("resources.term1y") },
                      { id: "2y", label: t("resources.term2y") },
                    ] as const).map((term) => (
                      <button
                        key={term.id}
                        type="button"
                        role="radio"
                        aria-checked={warrantyTerm === term.id}
                        onClick={() => setWarrantyTerm(term.id)}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-start text-xs font-bold transition-all",
                          warrantyTerm === term.id
                            ? "border-sage-brand bg-sage-tint text-sage-dark"
                            : "border-card-border bg-panel text-ink-secondary hover:border-sage-border",
                        )}
                      >
                        {term.label}
                        <span
                          className={cn(
                            "flex h-4 w-4 items-center justify-center rounded-full border",
                            warrantyTerm === term.id
                              ? "border-sage-brand bg-sage-brand"
                              : "border-card-border bg-white",
                          )}
                          aria-hidden
                        >
                          {warrantyTerm === term.id ? (
                            <CheckCircle2 className="h-3 w-3 text-white" />
                          ) : null}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}

                {resourceTab === "realtor" ? (
                  <ul className="mt-6 space-y-3">
                    {[t("resources.realtorDesc"), t("topbar.trust"), t("resources.tourNote")].map(
                      (item, index) => (
                        <li
                          key={index}
                          className="flex items-start gap-2.5 text-xs leading-6 text-ink-secondary"
                        >
                          <FileCheck2
                            className="mt-0.5 h-4 w-4 shrink-0 text-sage-brand"
                            aria-hidden
                          />
                          {item}
                        </li>
                      ),
                    )}
                  </ul>
                ) : null}

                {resourceTab === "contact" ? (
                  <address className="mt-6 space-y-4 not-italic">
                    <div className="flex items-start gap-3">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage-tint text-sage-brand">
                        <MapPin className="h-4 w-4" aria-hidden />
                      </span>
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                          {t("resources.headOffice")}
                        </p>
                        <p className="mt-1 text-xs leading-6 text-ink-secondary">
                          {address}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage-tint text-sage-brand">
                        <Clock className="h-4 w-4" aria-hidden />
                      </span>
                      <div>
                        <p className="text-xs leading-6 text-ink-secondary">
                          {hours}
                        </p>
                        <p className="mt-1 text-[11px] text-ink-muted">
                          {t("resources.tourNote")}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <a
                        href={telHref(phone)}
                        className="inline-flex items-center gap-2 rounded-full border border-card-border bg-white px-4 py-2 text-xs font-bold text-slate-brand transition-colors hover:border-sage-brand"
                        dir="ltr"
                      >
                        <Phone className="h-3.5 w-3.5 text-sage-brand" aria-hidden />
                        {phone}
                      </a>
                      <a
                        href={`mailto:${email}`}
                        className="inline-flex items-center gap-2 rounded-full border border-card-border bg-white px-4 py-2 text-xs font-bold text-slate-brand transition-colors hover:border-sage-brand"
                      >
                        <Mail className="h-3.5 w-3.5 text-sage-brand" aria-hidden />
                        {email}
                      </a>
                    </div>
                    <a
                      href={whatsappHref(contact.whatsapp || phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-xs font-bold text-sage-brand transition-colors hover:text-sage-hover"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden />
                      {t("resources.whatsapp")}
                    </a>
                  </address>
                ) : null}
              </Card>

              <Card className="bg-limestone p-6">
                <p className="flex items-center gap-2 text-xs font-bold text-slate-brand">
                  <Building2 className="h-4 w-4 text-sage-brand" aria-hidden />
                  {t("topbar.trust")}
                </p>
                <p className="mt-2 text-[11px] leading-6 text-ink-muted">
                  {t("floor.floorPlan")}
                </p>
              </Card>
            </div>
          </Reveal>

          <Reveal className="lg:col-span-7" delay={100}>
            <Card className="p-7 md:p-9">
              <form className="space-y-5" onSubmit={submit} noValidate>
                <div
                  className="absolute -start-[9999px] h-px w-px overflow-hidden opacity-0"
                  aria-hidden
                >
                  <label htmlFor="portal-website">Website</label>
                  <input
                    id="portal-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={form.website}
                    onChange={(event) => update("website", event.target.value)}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="portal-name" required>
                      {t("resources.fullName")}
                    </FieldLabel>
                    <input
                      id="portal-name"
                      type="text"
                      required
                      maxLength={120}
                      value={form.fullName}
                      onChange={(event) => update("fullName", event.target.value)}
                      aria-invalid={errors.fullName || undefined}
                      className={cn(inputClasses, errors.fullName && "border-[#B45309]")}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="portal-email">
                      {t("resources.emailLabel")}
                    </FieldLabel>
                    <input
                      id="portal-email"
                      type="email"
                      dir="ltr"
                      maxLength={200}
                      value={form.email}
                      onChange={(event) => update("email", event.target.value)}
                      aria-invalid={errors.email || undefined}
                      className={cn(
                        inputClasses,
                        "text-start",
                        errors.email && "border-[#B45309]",
                      )}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="portal-phone">
                      {t("resources.phoneLabel")}
                    </FieldLabel>
                    <input
                      id="portal-phone"
                      type="tel"
                      dir="ltr"
                      maxLength={30}
                      placeholder="+93 70 777 7677"
                      value={form.phone}
                      onChange={(event) => update("phone", event.target.value)}
                      aria-invalid={errors.phone || undefined}
                      className={cn(
                        inputClasses,
                        "text-start",
                        errors.phone && "border-[#B45309]",
                      )}
                    />
                  </div>
                  {resourceTab === "realtor" ? (
                    <div>
                      <FieldLabel htmlFor="portal-agency" required>
                        {t("resources.agency")}
                      </FieldLabel>
                      <input
                        id="portal-agency"
                        type="text"
                        required
                        maxLength={160}
                        value={form.agency}
                        onChange={(event) => update("agency", event.target.value)}
                        aria-invalid={errors.agency || undefined}
                        className={cn(inputClasses, errors.agency && "border-[#B45309]")}
                      />
                    </div>
                  ) : (
                    <div>
                      <FieldLabel htmlFor="portal-subject">
                        {t("resources.subject")}
                      </FieldLabel>
                      <input
                        id="portal-subject"
                        type="text"
                        maxLength={200}
                        value={form.subject}
                        onChange={(event) => update("subject", event.target.value)}
                        className={inputClasses}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <FieldLabel htmlFor="portal-message" required>
                    {t("resources.message")}
                  </FieldLabel>
                  <textarea
                    id="portal-message"
                    rows={5}
                    required
                    minLength={5}
                    maxLength={2000}
                    value={form.message}
                    onChange={(event) => update("message", event.target.value)}
                    aria-invalid={errors.message || undefined}
                    className={cn(
                      inputClasses,
                      "resize-y",
                      errors.message && "border-[#B45309]",
                    )}
                  />
                </div>

                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <Button type="submit" arrow disabled={status === "sending"}>
                    {status === "sending" ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <Send className="h-4 w-4" aria-hidden />
                    )}
                    {status === "sending" ? t("resources.sending") : t("resources.submit")}
                  </Button>
                  <p className="flex items-center gap-2 text-[10px] text-ink-muted">
                    <ShieldCheck className="h-3.5 w-3.5 text-sage-brand" aria-hidden />
                    {t("resources.privacy")}
                  </p>
                </div>

                <div aria-live="polite" role="status">
                  {status === "success" ? (
                    <p className="flex items-start gap-2 rounded-2xl border border-sage-border bg-sage-tint p-4 text-xs leading-6 text-sage-dark">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      {t("resources.success")}
                    </p>
                  ) : null}
                  {status === "error" ? (
                    <p className="rounded-2xl border border-[#F3D9A4] bg-[#FEF6E7] p-4 text-xs leading-6 text-[#9A6700]">
                      {t("resources.error")}
                    </p>
                  ) : null}
                  {status === "rate" ? (
                    <p className="rounded-2xl border border-[#F3D9A4] bg-[#FEF6E7] p-4 text-xs leading-6 text-[#9A6700]">
                      {t("resources.rateLimited")}
                    </p>
                  ) : null}
                </div>
              </form>
            </Card>
          </Reveal>
        </div>

        {contact.faqs.length ? (
          <div className="mt-20" aria-labelledby="faq-title">
            <Reveal>
              <SectionHeading
                eyebrow={t("faq.eyebrow")}
                title={t("faq.title")}
                titleId="faq-title"
                align="center"
              />
            </Reveal>
            <div className="mx-auto mt-9 grid max-w-5xl gap-3 md:grid-cols-2">
              {contact.faqs.map((item, index) => {
                const open = openFaq === index;
                return (
                  <Card key={`${item.question}-${index}`} className="h-fit p-0">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open ? null : index)}
                      className="flex w-full items-center justify-between gap-4 p-5 text-start"
                    >
                      <span className="text-sm font-bold leading-7 text-slate-brand">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-sage-brand transition-transform",
                          open && "rotate-180",
                        )}
                        aria-hidden
                      />
                    </button>
                    {open ? (
                      <p className="border-t border-divider px-5 py-4 text-xs leading-7 text-ink-secondary">
                        {item.answer}
                      </p>
                    ) : null}
                  </Card>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}