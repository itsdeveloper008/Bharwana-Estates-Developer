import Link from "next/link";
import { PropertyCard } from "@/components/properties/property-card";
import type { LandingFaq, SectorRow, SeoLanding, SizePriceRow } from "@/content/seo-landings";
import { formatLandingPrice, landingPriceSummary } from "@/content/seo-landings";
import type { Property } from "@/lib/types";

const TABLE_CLASS = "mt-4 w-full text-left text-sm";
const TH_CLASS = "border-b border-forest/10 py-2.5 pr-4 font-medium text-forest";
const TD_CLASS = "border-b border-forest/5 py-2.5 pr-4 text-[#526057]";

export function SeoLandingView({
  landing,
  properties,
  related,
  pricesBySize,
  sectors,
  faqs,
}: {
  landing: SeoLanding;
  properties: Property[];
  related: SeoLanding[];
  pricesBySize: SizePriceRow[];
  sectors: SectorRow[];
  faqs: LandingFaq[];
}) {
  const summary = landingPriceSummary(properties);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-forest">
              Home
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href="/properties" className="hover:text-forest">
              Properties
            </Link>
          </li>
          {landing.filter.sector ? (
            <>
              <li aria-hidden>/</li>
              <li>
                <Link href="/dha-multan" className="hover:text-forest">
                  DHA Multan
                </Link>
              </li>
            </>
          ) : null}
          <li aria-hidden>/</li>
          <li className="text-forest">{landing.h1}</li>
        </ol>
      </nav>

      <header className="mt-8 max-w-3xl">
        <h1 className="font-serif text-3xl text-forest sm:text-4xl">{landing.h1}</h1>
        <p className="mt-4 text-base leading-relaxed text-[#526057]">
          {landing.intro}
          {summary ? ` ${summary}` : ""}
        </p>
      </header>

      <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {properties.map((property, index) => (
          <PropertyCard key={property.id} property={property} priority={index < 3} />
        ))}
      </div>

      {pricesBySize.length > 0 ? (
        <section className="mt-16 max-w-3xl">
          <h2 className="font-serif text-2xl text-forest">Asking prices by size</h2>
          <p className="mt-2 text-sm text-[#526057]">
            From the listings on this page. Prices are set by owners and dealers and can change.
          </p>
          <div className="overflow-x-auto">
            <table className={TABLE_CLASS}>
              <thead>
                <tr>
                  <th className={TH_CLASS}>Size</th>
                  <th className={TH_CLASS}>Type</th>
                  <th className={TH_CLASS}>Listings</th>
                  <th className={TH_CLASS}>Asking price</th>
                </tr>
              </thead>
              <tbody>
                {pricesBySize.map((row) => (
                  <tr key={`${row.size}-${row.kind}`}>
                    <td className={TD_CLASS}>{row.size}</td>
                    <td className={TD_CLASS}>{row.kind}</td>
                    <td className={TD_CLASS}>{row.count}</td>
                    <td className={TD_CLASS}>
                      {row.min === row.max
                        ? formatLandingPrice(row.min)
                        : `${formatLandingPrice(row.min)} to ${formatLandingPrice(row.max)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {sectors.length > 1 || (sectors.length === 1 && !landing.filter.sector) ? (
        <section className="mt-16 max-w-3xl">
          <h2 className="font-serif text-2xl text-forest">DHA Multan sectors</h2>
          <p className="mt-2 text-sm text-[#526057]">How many of these listings are in each sector, and where prices start.</p>
          <div className="overflow-x-auto">
            <table className={TABLE_CLASS}>
              <thead>
                <tr>
                  <th className={TH_CLASS}>Sector</th>
                  <th className={TH_CLASS}>Listings</th>
                  <th className={TH_CLASS}>From</th>
                </tr>
              </thead>
              <tbody>
                {sectors.map((row) => (
                  <tr key={row.sector}>
                    <td className={TD_CLASS}>
                      {row.slug ? (
                        <Link href={`/${row.slug}`} className="text-forest underline-offset-4 hover:underline">
                          Sector {row.sector}
                        </Link>
                      ) : (
                        `Sector ${row.sector}`
                      )}
                    </td>
                    <td className={TD_CLASS}>{row.count}</td>
                    <td className={TD_CLASS}>{Number.isFinite(row.min) ? formatLandingPrice(row.min) : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {faqs.length > 0 ? (
        <section className="mt-16 max-w-3xl">
          <h2 className="font-serif text-2xl text-forest">Questions buyers ask</h2>
          <dl className="mt-4 divide-y divide-forest/10">
            {faqs.map((faq) => (
              <div key={faq.question} className="py-4">
                <dt className="font-medium text-forest">{faq.question}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-[#526057]">{faq.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {related.length > 0 ? (
        <aside className="mt-16 border-t border-forest/10 pt-10">
          <h2 className="font-serif text-2xl text-forest">Related searches</h2>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm">
            {related.map((item) => (
              <li key={item.slug}>
                <Link href={`/${item.slug}`} className="text-forest underline-offset-4 hover:underline">
                  {item.h1}
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      ) : null}
    </div>
  );
}
