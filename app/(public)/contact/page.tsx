import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { breadcrumbJsonLd, JsonLd, organizationJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl } from "@/lib/seo/site";
import {
  SITE_EMAIL,
  SITE_OFFICE_ADDRESS,
  SITE_OFFICE_ADDRESS_LINES,
  SITE_OFFICE_HOURS,
  SITE_PHONE_DISPLAY,
  SITE_PHONE_E164,
  SITE_WHATSAPP_E164,
} from "@/lib/site-contact";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Contact Bharwana Estates in Multan: office address in Buch Villas Phase 2, phone, WhatsApp and email for buying, selling or renting property.",
  alternates: { canonical: absoluteUrl("/contact") },
};

const MAP_QUERY = encodeURIComponent(SITE_OFFICE_ADDRESS);
const MAP_EMBED_SRC = `https://www.google.com/maps?q=${MAP_QUERY}&output=embed`;
const DIRECTIONS_HREF = `https://www.google.com/maps/dir/?api=1&destination=${MAP_QUERY}`;
const WHATSAPP_HREF = `https://wa.me/${SITE_WHATSAPP_E164}?text=${encodeURIComponent(
  "Hi Bharwana Estates, I'd like to know more about your listings.",
)}`;

function ContactRow({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Phone;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-4 border-b border-forest/10 py-5 last:border-b-0">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gold" strokeWidth={1.5} />
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        <div className="mt-1.5 text-base text-forest">{children}</div>
      </div>
    </div>
  );
}

export default function ContactPage() {
  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ])}
      />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <p className="type-eyebrow">Contact</p>
        <h1 className="mt-3 font-serif text-4xl leading-tight text-forest sm:text-5xl">
          Visit or call Bharwana Estates
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-forest/75 sm:text-lg">
          Buying, selling or renting in Multan? Call, send a WhatsApp message or visit our office
          in Buch Villas Phase 2 and our team will help you.
        </p>

        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          <div>
            <ContactRow icon={MapPin} label="Office address">
              <address className="not-italic leading-relaxed">
                {SITE_OFFICE_ADDRESS_LINES[0]}
                <br />
                {SITE_OFFICE_ADDRESS_LINES[1]}
              </address>
              <a
                href={DIRECTIONS_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-sm font-medium text-gold-700 underline-offset-4 hover:underline"
              >
                Get directions
              </a>
            </ContactRow>
            <ContactRow icon={Phone} label="Phone">
              <a href={`tel:${SITE_PHONE_E164}`} className="hover:text-gold-700">
                {SITE_PHONE_DISPLAY}
              </a>
            </ContactRow>
            <ContactRow icon={Phone} label="WhatsApp">
              <a
                href={WHATSAPP_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-gold-700"
              >
                {SITE_PHONE_DISPLAY}
              </a>
            </ContactRow>
            <ContactRow icon={Mail} label="Email">
              <a href={`mailto:${SITE_EMAIL}`} className="break-all hover:text-gold-700">
                {SITE_EMAIL}
              </a>
            </ContactRow>
            {SITE_OFFICE_HOURS.length > 0 ? (
              <ContactRow icon={Clock} label="Office hours">
                <dl className="space-y-1">
                  {SITE_OFFICE_HOURS.map((row) => (
                    <div key={row.days} className="flex flex-wrap gap-x-3">
                      <dt>{row.days}</dt>
                      <dd className="text-forest/75">{row.hours}</dd>
                    </div>
                  ))}
                </dl>
              </ContactRow>
            ) : null}
          </div>

          <div className="overflow-hidden rounded-2xl border border-forest/10 bg-cream/50">
            <iframe
              title="Bharwana Estates office on Google Maps"
              src={MAP_EMBED_SRC}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="block h-80 w-full border-0 sm:h-[28rem]"
            />
          </div>
        </div>
      </section>
    </>
  );
}
