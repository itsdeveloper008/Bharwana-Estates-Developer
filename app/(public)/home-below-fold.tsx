"use client";

import Image from "next/image";
import { useState } from "react";
import { Reveal } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";

const principles = [
  {
    n: "01",
    label: "Direct from the owner",
    title: "Direct ownership",
    copy: "Homes presented by the people who know them best.",
    annotation: "Speak directly with the household behind the home.",
    image: "/why-01.webp",
    alt: "A composed modern residence at dusk",
  },
  {
    n: "02",
    label: "Verified before the floor",
    title: "Verified properties",
    copy: "Important property details are reviewed before presentation.",
    annotation: "Every listing earns its place through careful review.",
    image: "/why-02.webp",
    alt: "Architectural villa with garden light",
  },
  {
    n: "03",
    label: "Counsel without pressure",
    title: "A quieter process",
    copy: "Clear communication and thoughtful viewings without pressure.",
    annotation: "Viewings that move at the pace of a decision.",
    image: "/why-03.webp",
    alt: "Calm interior light in a premium residence",
  },
] as const;

function VisionMissionSection() {
  return (
    <section className="border-t border-forest/5 bg-ivory py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
        <Reveal
          amount={0.4}
          className="mx-auto max-w-2xl text-center"
        >
          <p className="type-eyebrow">Who we are</p>
          <h2 className="mt-4 font-serif text-[2.25rem] leading-[1.12] text-[#082B1D] sm:text-4xl">
            Building trust, one address at a time.
          </h2>
        </Reveal>

        <div className="mt-14 grid gap-10 sm:mt-16 lg:grid-cols-2 lg:gap-16">
          <Reveal
            as="article"
            y={14}
            duration={0.5}
            className="border-t border-[#B89545]/50 pt-8"
          >
            <p className="type-eyebrow">Our vision</p>
            <h3 className="mt-4 font-serif text-2xl text-[#082B1D] sm:text-[1.75rem]">
              A house deserves a careful introduction.
            </h3>
            <p className="mt-4 text-sm leading-relaxed text-[#526057] sm:text-[15px] sm:leading-[1.75]">
              We see a market where buying or selling a home feels considered, never hurried, where
              direct-from-owner residences and Dealer-verified stock share one honest floor, and
              families compare with clarity rather than noise.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-[#526057] sm:text-[15px] sm:leading-[1.75]">
              Equal footing between buyer and owner is not a slogan. It is how every listing earns
              its place on the floor.
            </p>
          </Reveal>

          <Reveal
            as="article"
            y={14}
            duration={0.5}
            delay={0.08}
            className="border-t border-[#B89545]/50 pt-8"
          >
            <p className="type-eyebrow">Our mission</p>
            <h3 className="mt-4 font-serif text-2xl text-[#082B1D] sm:text-[1.75rem]">
              One floor. Honest introductions.
            </h3>
            <p className="mt-4 text-sm leading-relaxed text-[#526057] sm:text-[15px] sm:leading-[1.75]">
              Bharwana Estates exists to place private homes and Dealer-verified residences on
              a single, honest floor. We favour clarity over noise, so every conversation starts
              with the property, not the pitch.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-[#526057] sm:text-[15px] sm:leading-[1.75]">
              From Lahore to Islamabad and beyond, we offer quiet counsel: clear documents, measured
              site visits, and a presentation that respects the address itself.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function WhyBharwanaSection() {
  const [active, setActive] = useState(0);
  const current = principles[active]!;

  return (
    <section className="relative overflow-hidden bg-[#F7F3EA] text-[#082B1D]">
      <div className="mx-auto max-w-[1280px] px-5 pb-24 pt-28 sm:px-8 sm:pb-28 sm:pt-32 lg:px-12">
        {/* Intro + photography - asymmetric */}
        <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)] lg:gap-14 xl:gap-16">
          <div className="relative z-10 max-w-[40rem] lg:pt-10">
            <Reveal
              as="p"
              amount={0.6}
              className="type-eyebrow"
            >
              Why Bharwana
            </Reveal>

            <Reveal
              as="h2"
              y={16}
              amount={0.5}
              duration={0.7}
              delay={0.05}
              className="mt-5 font-serif text-[2.35rem] leading-[1.12] tracking-tight text-[#082B1D] sm:text-[2.75rem] lg:text-[3.75rem] lg:leading-[1.08]"
            >
              <span className="block sm:whitespace-nowrap">Homes deserve</span>
              <span className="block sm:whitespace-nowrap">a more thoughtful</span>
              <span className="block sm:whitespace-nowrap">introduction.</span>
            </Reveal>

            <Reveal
              as="p"
              amount={0.5}
              duration={0.6}
              delay={0.12}
              className="type-subheading max-w-[38rem]"
            >
              Property should feel considered, transparent, and personal. We bring homes, owners, and
              buyers together without unnecessary noise.
            </Reveal>

            <Reveal
              as="p"
              y={10}
              amount={0}
              delay={0.2}
              className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#526057]"
            >
              <span>Private residences</span>
              <span className="text-gold-700" aria-hidden>
                ·
              </span>
              <span>Verified homes</span>
              <span className="text-gold-700" aria-hidden>
                ·
              </span>
              <span>Thoughtful service</span>
            </Reveal>
          </div>

          <Reveal
            scale={0.98}
            amount={0.2}
            duration={0.8}
            delay={0.08}
            className="relative lg:-mt-4"
          >
            <div className="group relative h-[380px] overflow-hidden rounded-[3px] sm:h-[460px] lg:h-[600px]">
              <div
                key={current.image}
                className="absolute inset-0 duration-500 ease-out animate-in fade-in motion-reduce:animate-none"
              >
                <Image
                  src={current.image}
                  alt={current.alt}
                  fill
                  className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.015]"
                  sizes="(max-width: 1024px) 100vw, 60vw"
                  priority={false}
                />
              </div>
            </div>
          </Reveal>
        </div>

        {/* Principles - whitespace only, no lines/boxes */}
        <div className="mt-20 grid gap-12 sm:mt-24 sm:grid-cols-3 sm:gap-10 lg:gap-16">
          {principles.map((item, index) => {
            const isActive = active === index;
            return (
              <Reveal key={item.n} delay={index * 0.1} duration={0.5} y={14}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(index)}
                  onFocus={() => setActive(index)}
                  onClick={() => setActive(index)}
                  className="group w-full rounded-2xl bg-transparent p-0 text-left outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-[#B89545]/40"
                >
                  <span
                    className={cn(
                      "font-serif text-[1.35rem] leading-none transition-colors duration-300",
                      isActive ? "text-[#B89545]" : "text-[#B89545]/70 group-hover:text-[#B89545]",
                    )}
                  >
                    {item.n}
                  </span>
                  <h3
                    className={cn(
                      "mt-3 font-serif text-[1.4rem] text-[#082B1D] transition-transform duration-300 sm:text-[1.55rem]",
                      isActive && "translate-x-[3px]",
                      "group-hover:translate-x-[3px]",
                    )}
                  >
                    {item.title}
                  </h3>
                  <p
                    className={cn(
                      "mt-2.5 max-w-[16rem] text-sm leading-relaxed transition-opacity duration-300",
                      isActive ? "text-[#526057] opacity-100" : "text-[#526057]/80 group-hover:opacity-100",
                    )}
                  >
                    {item.copy}
                  </p>
                </button>
              </Reveal>
            );
          })}
        </div>

        {/* Quote - whitespace separation only */}
        <Reveal
          as="blockquote"
          amount={0.5}
          duration={0.65}
          className="mx-auto mt-20 max-w-2xl text-center sm:mt-24"
        >
          <p className="font-serif text-[1.75rem] italic font-normal leading-[1.3] text-[#082B1D] sm:text-[2.35rem] sm:leading-[1.28]">
            “A house deserves a careful introduction.”
          </p>
          <footer className="mt-5 type-eyebrow">
            Bharwana Estates
          </footer>
        </Reveal>
      </div>
    </section>
  );
}


export function HomeBelowFold() {
  return (
    <>
      <VisionMissionSection />
      <WhyBharwanaSection />
    </>
  );
}
