import type { Locale, RoomSummary } from "@venuepilot/contracts";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";
import { localizedPageMetadata } from "@/i18n/metadata";
import { type CatalogueFacts, catalogueFacts } from "@/lib/catalogue";
import { formatNumber } from "@/lib/format";
import { api } from "@/services";

export const dynamic = "force-dynamic";

function faqsFor(locale: Locale, facts: CatalogueFacts | null) {
  const duration = facts?.durations.map((value) => formatNumber(value, locale)).join(" / ") ?? "";
  const playerRange = facts
    ? `${formatNumber(facts.minPlayers, locale)}–${formatNumber(facts.maxPlayers, locale)}`
    : "";
  const faqs = {
    fr: [
      ["Est-ce une session privée\u00a0?", "Oui. Le créneau réservé est dédié à votre équipe."],
      [
        "Combien de temps dure une partie\u00a0?",
        `Les expériences durent ${duration} minutes. Prévoyez du temps avant et après pour l’accueil.`,
      ],
      [
        "Combien de joueurs peuvent participer\u00a0?",
        `Selon la salle, les équipes comptent ${playerRange} joueurs. Le sélecteur de réservation filtre automatiquement les salles adaptées.`,
      ],
      [
        "Le paiement en ligne est-il disponible\u00a0?",
        "Aucun paiement n’est demandé pendant l’envoi de la réservation. L’équipe vous contacte après avoir étudié la demande.",
      ],
      [
        "Les salles sont-elles accessibles\u00a0?",
        "Appelez-nous avant de réserver afin de vérifier précisément les aménagements adaptés à votre besoin.",
      ],
    ],
    en: [
      ["Is the session private?", "Yes. Your selected time is dedicated to your team."],
      [
        "How long is a game?",
        `Experiences last ${duration} minutes. Allow extra time before and after for reception.`,
      ],
      [
        "How many players can join?",
        `Depending on the platform, teams range from ${playerRange} players. Booking automatically filters suitable rooms.`,
      ],
      [
        "Can I pay online?",
        "No payment is collected while sending a booking request. The team contacts you after reviewing it.",
      ],
      [
        "Are the platforms accessible?",
        "Call before booking so the team can verify the exact arrangements for your needs.",
      ],
    ],
    ar: [
      ["هل الجلسة خاصة؟", "نعم. الموعد المحجوز مخصص لفريقكم فقط."],
      [
        "كم تستغرق اللعبة؟",
        `تستغرق التجارب ${duration} دقيقة، مع وقت إضافي للاستقبال قبلها وبعدها.`,
      ],
      [
        "كم عدد اللاعبين؟",
        `حسب الغرفة، تستقبل الفرق من ${playerRange} لاعبين. يرشح الحجز الغرف المناسبة تلقائيًا.`,
      ],
      [
        "هل الدفع الإلكتروني متاح؟",
        "لا يُطلب الدفع عند إرسال طلب الحجز. يتواصل معكم الفريق بعد مراجعته.",
      ],
      [
        "هل الغرف مهيأة لذوي الاحتياجات؟",
        "اتصلوا بنا قبل الحجز ليتحقق الفريق من الترتيبات المناسبة لاحتياجاتكم.",
      ],
    ],
  } satisfies Record<Locale, Array<readonly [string, string]>>;
  return facts ? faqs[locale] : faqs[locale].filter((_, index) => index !== 1 && index !== 2);
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = dictionary(locale);
  return localizedPageMetadata(locale, "/faq", copy.nav.faq, copy.pages.faqTitle);
}

export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const copy = dictionary(locale);
  let rooms: RoomSummary[] = [];
  try {
    rooms = await api.rooms(locale);
  } catch {
    /* The answers below expose an explicit unavailable value. */
  }
  const faqs = faqsFor(locale, catalogueFacts(rooms));
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(([question, answer]) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
  return (
    <>
      <script type="application/ld+json">
        {JSON.stringify(structuredData).replace(/</g, "\\u003c")}
      </script>
      <header className="page-hero narrow">
        <p className="overline">FAQ</p>
        <h1 className="page-title">{copy.pages.faqTitle}</h1>
      </header>
      <section className="section narrow">
        <div className="faq-list">
          {faqs.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
