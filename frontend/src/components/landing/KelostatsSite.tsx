"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FaArrowRight,
  FaArrowUpRightFromSquare,
  FaBars,
  FaBolt,
  FaBookOpen,
  FaChartLine,
  FaCheck,
  FaChevronLeft,
  FaChevronRight,
  FaClock,
  FaComments,
  FaDatabase,
  FaFileLines,
  FaFilePdf,
  FaFilePowerpoint,
  FaGaugeHigh,
  FaGlobe,
  FaLayerGroup,
  FaPenToSquare,
  FaShieldHalved,
  FaXmark,
} from "react-icons/fa6";
import {
  COPILOT_SHOWCASE,
  GUIDE_CATEGORIES,
  GuideCategory,
  LANDING_NAV_ITEMS,
  PLATFORM_METRICS,
  PROBLEM_MATRIX,
  PRODUCT_GUIDES,
  ProductGuide,
  SIMPLE_STEPS,
} from "@/utils/siteContent";
import AuthModal, { AuthModalMode } from "./AuthModal";
import BrandLogo from "@/components/common/Logo";
import { Button, ButtonLink } from "@/components/common/Button";

function useGuideReader() {
  const [activeCategory, setActiveCategory] = useState<GuideCategory>("All");
  const [selectedGuide, setSelectedGuide] = useState<ProductGuide | null>(null);

  useEffect(() => {
    if (!selectedGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedGuide(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedGuide]);

  const filteredGuides =
    activeCategory === "All"
      ? PRODUCT_GUIDES
      : PRODUCT_GUIDES.filter((g) => g.category === activeCategory);

  const selectedIdx = selectedGuide
    ? PRODUCT_GUIDES.findIndex((g) => g.slug === selectedGuide.slug)
    : -1;
  const prevGuide = selectedIdx > 0 ? PRODUCT_GUIDES[selectedIdx - 1] : null;
  const nextGuide =
    selectedIdx >= 0 && selectedIdx < PRODUCT_GUIDES.length - 1
      ? PRODUCT_GUIDES[selectedIdx + 1]
      : null;

  return {
    activeCategory,
    setActiveCategory,
    selectedGuide,
    setSelectedGuide,
    filteredGuides,
    prevGuide,
    nextGuide,
  };
}

interface LandingHeaderProps {
  onOpenAuth: (mode: AuthModalMode) => void;
}

function LandingHeader({ onOpenAuth }: LandingHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleAuth = (mode: AuthModalMode) => {
    setMobileMenuOpen(false);
    onOpenAuth(mode);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <BrandLogo className="h-8 sm:h-9 w-auto" />
        </Link>

        <nav className="hidden md:flex items-center gap-8 text-[13px] font-medium text-slate-600">
          {LANDING_NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href} className="hover:text-slate-950 transition-colors">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <Button variant="ghost" size="sm" onClick={() => handleAuth("login")}>
            Sign in
          </Button>
          <Button variant="primary" size="sm" onClick={() => handleAuth("signup")}>
            <span>Create Account</span>
            <FaArrowRight className="w-3 h-3" />
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-lg text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
        >
          {mobileMenuOpen ? <FaXmark className="w-5 h-5" /> : <FaBars className="w-5 h-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-5 py-4 space-y-3 text-sm">
          {LANDING_NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block py-1.5 text-slate-800 font-medium border-b border-slate-100"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-2 flex items-center gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => handleAuth("login")}>
              Sign in
            </Button>
            <Button variant="primary" className="flex-1" onClick={() => handleAuth("signup")}>
              Get started
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}

interface HeroSectionProps {
  onOpenAuth: (mode: AuthModalMode) => void;
}

function HeroSection({ onOpenAuth }: HeroSectionProps) {
  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 sm:pt-16 pb-12 sm:pb-16">
      <div className="max-w-4xl">
        <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500 mb-5">
          <span className="w-6 h-px bg-[#FF5148]" aria-hidden="true" />
          <span>Databases to Presentations</span>
        </div>

        <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[56px] font-normal text-[#111111] leading-[1.09] tracking-[-0.015em]">
          Build presentation-ready dashboards from your database, one slide at a time.
        </h1>

        <p className="mt-5 text-base sm:text-[17px] text-slate-600 leading-relaxed max-w-2xl">
          Connect PostgreSQL, MySQL, or Oracle — or your business documents. Work beside Copilot in{" "}
          <strong className="text-slate-900 font-semibold">Agent mode</strong> to create slides or{" "}
          <strong className="text-slate-900 font-semibold">Q&amp;A mode</strong> for instant
          answers, then download editable PowerPoint or PDF decks.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={() => onOpenAuth("signup")}>
            <span>Start a workspace</span>
            <FaArrowRight className="w-3.5 h-3.5" />
          </Button>
          <ButtonLink variant="secondary" href="#copilot">
            <FaBookOpen className="w-3.5 h-3.5 text-slate-500" />
            <span>See Copilot in action</span>
          </ButtonLink>
        </div>
      </div>

      <figure className="mt-10 sm:mt-12">
        <div className="rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
          <img
            src="/images/copilot-sales-trend.webp"
            alt="Real KeloStats workspace showing Monthly Sales Revenue Over Time dashboard slide built alongside Copilot"
            className="w-full h-auto block"
          />
        </div>
        <figcaption className="mt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 border-b border-slate-200 pb-4">
          <span>
            Live workspace — Monthly sales trend chart and KPI cards created directly from a
            connected database using KeloStats Copilot.
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400 shrink-0">
            Real Product Capture
          </span>
        </figcaption>
      </figure>
    </section>
  );
}

const MARQUEE_ITEMS = [
  { label: "PostgreSQL", icon: FaDatabase },
  { label: "MySQL", icon: FaDatabase },
  { label: "Oracle", icon: FaDatabase },
  { label: "PDF Documents", icon: FaFileLines },
  { label: "Web Research", icon: FaGlobe },
  { label: "Slide-by-Slide Control", icon: FaLayerGroup },
  { label: "Copilot Agent Mode", icon: FaBolt },
  { label: "Instant Q&A Mode", icon: FaComments },
  { label: "Read-Only Safety", icon: FaShieldHalved },
  { label: "Direct Slide Editing", icon: FaPenToSquare },
  { label: "PowerPoint Export", icon: FaFilePowerpoint },
  { label: "PDF Export", icon: FaFilePdf },
];

function CapabilitiesMarquee() {
  return (
    <section
      aria-label="Supported sources and capabilities"
      className="ks-marquee-wrapper border-y border-slate-200 bg-white overflow-hidden py-4"
    >
      <div className="ks-marquee-track flex items-center">
        {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={`${item.label}-${idx}`}
              className="flex items-center gap-2.5 px-7 text-slate-700 shrink-0"
            >
              <Icon className="w-3.5 h-3.5 text-[#FF5148]" aria-hidden="true" />
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] font-medium">
                {item.label}
              </span>
              <span className="ml-5 w-1 h-1 rounded-full bg-slate-300" aria-hidden="true" />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function WhyKelostatsSection() {
  return (
    <section id="why" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        <div className="lg:col-span-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#FF5148] font-semibold">
            Why KeloStats
          </p>
          <h2 className="mt-3 font-editorial text-3xl sm:text-4xl font-normal text-[#111111] leading-tight">
            Stop letting slide tools guess your business numbers.
          </h2>
          <blockquote className="mt-6 border-l-2 border-[#FF5148] pl-4 font-editorial italic text-lg text-slate-700 leading-relaxed">
            “Other tools generate 15 generic slides at once. KeloStats builds the exact slide you
            ask for — backed by your real database.”
          </blockquote>
        </div>

        <div className="lg:col-span-8 space-y-6 text-[15px] text-slate-600 leading-relaxed">
          <p>
            Most slide generators work the same way: enter a topic, wait, and receive a full deck
            filled with generic bullet points and placeholder charts. None of them connect to your
            live business tables, so you end up exporting spreadsheets and rebuilding every
            dashboard inside PowerPoint anyway.
          </p>
          <p>
            KeloStats was designed for real reviews. Connect your database or upload reports, keep{" "}
            <strong className="text-slate-900 font-semibold">slide-by-slide control</strong>, ask
            quick questions in Q&amp;A mode, or let Agent mode turn your metrics into clean KPI
            cards, charts, and tables ready to present.
          </p>

          <div className="pt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-y border-slate-900 font-mono text-[10px] uppercase tracking-[0.13em] text-slate-900">
                  <th className="py-3 pr-4 font-semibold w-[22%]">What matters</th>
                  <th className="py-3 px-4 font-semibold w-[25%]">Other slide tools</th>
                  <th className="py-3 px-4 font-semibold w-[24%]">Manual PowerPoint</th>
                  <th className="py-3 pl-4 font-semibold w-[29%] text-[#FF5148]">KeloStats</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {PROBLEM_MATRIX.map((row) => (
                  <tr key={row.criterion} className="align-top">
                    <td className="py-3.5 pr-4 font-semibold text-slate-900">{row.criterion}</td>
                    <td className="py-3.5 px-4 text-slate-500">{row.otherTools}</td>
                    <td className="py-3.5 px-4 text-slate-500">{row.manualWork}</td>
                    <td className="py-3.5 pl-4 text-slate-900 font-medium">{row.kelostats}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}

interface CopilotShowcaseSectionProps {
  onOpenAuth: (mode: AuthModalMode) => void;
}

function CopilotShowcaseSection({ onOpenAuth }: CopilotShowcaseSectionProps) {
  const [activeModeIdx, setActiveModeIdx] = useState(0);
  const activeShowcase = COPILOT_SHOWCASE[activeModeIdx];

  return (
    <section id="copilot" className="border-y border-slate-200 bg-white py-16 sm:py-24">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#FF5148] font-semibold">
              Copilot Side by Side
            </p>
            <h2 className="mt-2 font-editorial text-3xl sm:text-4xl font-normal text-[#111111]">
              One Copilot. Build slides or ask quick questions.
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {COPILOT_SHOWCASE.map((item, idx) => (
              <Button
                key={item.id}
                variant={idx === activeModeIdx ? "dark" : "secondary"}
                size="sm"
                onClick={() => setActiveModeIdx(idx)}
              >
                {item.id === "agent" ? (
                  <FaBolt className="w-3 h-3" />
                ) : (
                  <FaComments className="w-3 h-3" />
                )}
                <span>{item.modeLabel}</span>
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8">
            <div className="rounded-xl border border-slate-200 bg-white shadow-md overflow-hidden">
              <img
                src={activeShowcase.image}
                alt={activeShowcase.imageAlt}
                className="w-full h-auto block"
              />
            </div>
            <p className="mt-3 text-xs text-slate-500">{activeShowcase.caption}</p>
          </div>

          <div className="lg:col-span-4 space-y-5">
            <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#f8fafc] border border-slate-200 font-mono text-[10px] uppercase tracking-wider text-slate-700 font-semibold">
              {activeShowcase.id === "agent" ? (
                <FaChartLine className="w-3 h-3 text-[#FF5148]" />
              ) : (
                <FaComments className="w-3 h-3 text-[#FF5148]" />
              )}
              <span>{activeShowcase.modeLabel}</span>
            </span>

            <h3 className="font-editorial text-2xl sm:text-3xl font-normal text-[#111111] leading-snug">
              {activeShowcase.title}
            </h3>

            <p className="text-sm text-slate-600 leading-relaxed">{activeShowcase.description}</p>

            <ul className="space-y-2.5 pt-2">
              {activeShowcase.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2.5 text-sm text-slate-800">
                  <FaCheck className="w-3.5 h-3.5 text-[#FF5148] mt-1 shrink-0" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>

            <div className="pt-2">
              <Button variant="primary" size="sm" onClick={() => onOpenAuth("signup")}>
                <span>Try Copilot free</span>
                <FaArrowRight className="w-3 h-3" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorksSection() {
  return (
    <section id="how-it-works" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
      <div className="max-w-2xl pb-10 border-b border-slate-200">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#FF5148] font-semibold">
          How It Works
        </p>
        <h2 className="mt-2 font-editorial text-3xl sm:text-4xl font-normal text-[#111111]">
          From connected data to presentation in four straightforward steps.
        </h2>
      </div>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {SIMPLE_STEPS.map((s) => (
          <div
            key={s.step}
            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between shadow-2xs"
          >
            <span className="font-mono text-xs font-semibold text-[#FF5148]">{s.step}</span>
            <div className="mt-3">
              <h3 className="text-base font-bold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.summary}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

interface GuidesSectionProps {
  activeCategory: GuideCategory;
  onCategoryChange: (category: GuideCategory) => void;
  guides: ProductGuide[];
  onSelectGuide: (guide: ProductGuide) => void;
}

function GuidesSection({
  activeCategory,
  onCategoryChange,
  guides,
  onSelectGuide,
}: GuidesSectionProps) {
  return (
    <section id="guides" className="border-t border-slate-200 bg-[#f8fafc] py-16 sm:py-24">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-900">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#FF5148] font-semibold">
              Guides &amp; Stories
            </p>
            <h2 className="mt-2 font-editorial text-3xl sm:text-4xl font-normal text-[#111111]">
              How teams turn live data into clear decks.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {GUIDE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onCategoryChange(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  activeCategory === cat
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {guides.length > 0 && (
          <>
            <article
              onClick={() => onSelectGuide(guides[0])}
              className="group cursor-pointer grid grid-cols-1 lg:grid-cols-12 gap-8 py-10 border-b border-slate-200"
            >
              <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 bg-white aspect-[16/9]">
                <img
                  src={guides[0].coverImage}
                  alt={guides[0].coverAlt}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
              </div>
              <div className="lg:col-span-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.15em] text-slate-500">
                    <span className="text-[#FF5148] font-semibold">
                      {guides[0].number} · {guides[0].category}
                    </span>
                    <span>·</span>
                    <span>{guides[0].date}</span>
                  </div>
                  <h3 className="mt-4 font-editorial text-2xl sm:text-3xl font-normal text-[#111111] leading-snug group-hover:text-[#FF5148] transition-colors">
                    {guides[0].title}
                  </h3>
                  <p className="mt-4 text-sm text-slate-600 leading-relaxed">
                    {guides[0].excerpt}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 text-slate-500 font-mono">
                    <FaClock className="w-3 h-3" />
                    {guides[0].readTime}
                  </span>
                  <span className="inline-flex items-center gap-2 font-semibold text-slate-900 group-hover:text-[#FF5148] transition-colors">
                    <span>Read guide</span>
                    <FaArrowUpRightFromSquare className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </article>

            {guides.length > 1 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10">
                {guides.slice(1).map((guide) => (
                  <article
                    key={guide.slug}
                    onClick={() => onSelectGuide(guide)}
                    className="group cursor-pointer flex flex-col h-full"
                  >
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white aspect-[16/9]">
                      <img
                        src={guide.coverImage}
                        alt={guide.coverAlt}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="mt-4 flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.15em] text-slate-500">
                      <span className="text-[#FF5148] font-semibold">{guide.number}</span>
                      <span>·</span>
                      <span>{guide.category}</span>
                    </div>
                    <h3 className="mt-2 font-editorial text-xl font-normal text-[#111111] leading-snug group-hover:text-[#FF5148] transition-colors">
                      {guide.title}
                    </h3>
                    <p className="mt-2 text-[13px] text-slate-600 leading-relaxed flex-1">
                      {guide.excerpt}
                    </p>
                    <div className="mt-5 pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                        <FaClock className="w-3 h-3" />
                        {guide.readTime}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-900 group-hover:text-[#FF5148] transition-colors">
                        <span>Read</span>
                        <FaArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

interface GuideReaderModalProps {
  guide: ProductGuide;
  prevGuide: ProductGuide | null;
  nextGuide: ProductGuide | null;
  onSelectGuide: (guide: ProductGuide) => void;
  onClose: () => void;
}

function GuideReaderModal({
  guide,
  prevGuide,
  nextGuide,
  onSelectGuide,
  onClose,
}: GuideReaderModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto border border-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-5 sm:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.15em] text-slate-500">
            <span className="text-[#FF5148] font-semibold">{guide.number}</span>
            <span>·</span>
            <span>{guide.category}</span>
            <span className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">{guide.readTime}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close guide"
          >
            <span>Close</span>
            <FaXmark className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="aspect-[16/9] w-full bg-[#f8fafc] border-b border-slate-200 overflow-hidden">
          <img
            src={guide.coverImage}
            alt={guide.coverAlt}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="px-5 sm:px-10 py-8 sm:py-10">
          <h2
            id="guide-modal-title"
            className="font-editorial text-2xl sm:text-4xl font-normal text-[#111111] leading-tight"
          >
            {guide.title}
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">{guide.subtitle}</p>

          <div className="mt-8 rounded-lg bg-[#f8fafc] border border-slate-200 border-l-4 border-l-[#FF5148] p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-slate-900 font-semibold">
              Key Highlights
            </p>
            <ul className="mt-3 space-y-2 text-[13px] text-slate-700 leading-relaxed">
              {guide.takeaways.map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <FaCheck className="w-3 h-3 text-[#FF5148] mt-1 shrink-0" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-9 space-y-7">
            {guide.sections.map((section) => (
              <section key={section.heading}>
                <h3 className="font-editorial text-xl sm:text-2xl text-[#111111]">
                  {section.heading}
                </h3>
                <div className="mt-3 space-y-4 text-[15px] text-slate-700 leading-[1.72]">
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="mt-12 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {prevGuide ? (
              <button
                type="button"
                onClick={() => onSelectGuide(prevGuide)}
                className="text-left p-4 rounded-lg border border-slate-200 hover:border-slate-400 transition-colors cursor-pointer"
              >
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <FaChevronLeft className="w-2.5 h-2.5" />
                  <span>Previous</span>
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-900 leading-snug">
                  {prevGuide.title}
                </p>
              </button>
            ) : (
              <div />
            )}

            {nextGuide && (
              <button
                type="button"
                onClick={() => onSelectGuide(nextGuide)}
                className="text-left sm:text-right p-4 rounded-lg border border-slate-200 hover:border-slate-400 transition-colors cursor-pointer"
              >
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500 flex items-center sm:justify-end gap-1.5">
                  <span>Next</span>
                  <FaChevronRight className="w-2.5 h-2.5" />
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-900 leading-snug">
                  {nextGuide.title}
                </p>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricsSection() {
  return (
    <section id="performance" className="border-t border-slate-200 bg-white py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-slate-200">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#FF5148] font-semibold inline-flex items-center gap-2">
              <FaGaugeHigh className="w-3.5 h-3.5" />
              <span>Performance &amp; Safety Snapshot</span>
            </p>
            <h2 className="mt-2 font-editorial text-3xl sm:text-4xl font-normal text-[#111111]">
              Measured from real workspace sessions.
            </h2>
          </div>
          <p className="text-xs text-slate-500 max-w-sm">
            Speed figures reflect actual recent runs logged on the KeloStats workspace.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {PLATFORM_METRICS.map((m) => (
            <div
              key={m.label}
              className="bg-[#f8fafc] border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between"
            >
              <p className="font-editorial text-3xl sm:text-4xl text-[#111111] tabular-nums">
                {m.value}
              </p>
              <div className="mt-3">
                <p className="text-sm font-semibold text-slate-900">{m.label}</p>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{m.note}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

interface ClosingCtaSectionProps {
  onOpenAuth: (mode: AuthModalMode) => void;
}

function ClosingCtaSection({ onOpenAuth }: ClosingCtaSectionProps) {
  return (
    <section className="border-t border-slate-200 bg-[#f8fafc] py-16 sm:py-20">
      <div className="max-w-3xl mx-auto px-5 sm:px-8 text-center">
        <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#111111]">
          Ready to build your next presentation from live data?
        </h2>
        <p className="mt-4 text-sm sm:text-[15px] text-slate-600 max-w-xl mx-auto leading-relaxed">
          Create your account, connect a database or document collection, and build editable
          dashboard slides one at a time.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button variant="primary" onClick={() => onOpenAuth("signup")} className="px-6">
            <span>Create account</span>
            <FaArrowRight className="w-3.5 h-3.5" />
          </Button>
          <Button variant="secondary" onClick={() => onOpenAuth("login")}>
            <span>Sign in</span>
          </Button>
        </div>
      </div>
    </section>
  );
}

interface LandingFooterProps {
  onOpenAuth: (mode: AuthModalMode) => void;
}

function LandingFooter({ onOpenAuth }: LandingFooterProps) {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 grid grid-cols-2 md:grid-cols-4 gap-8 text-xs">
        <div className="col-span-2 md:col-span-1">
          <BrandLogo className="h-8 w-auto" />
          <p className="mt-3 text-slate-600 leading-relaxed max-w-xs">
            Build presentation-ready dashboards from your databases and documents, one slide at a
            time.
          </p>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-900 font-semibold">
            Explore
          </p>
          <ul className="mt-3 space-y-2 text-slate-600">
            <li>
              <a href="#why" className="hover:text-slate-950 transition-colors">
                Why KeloStats
              </a>
            </li>
            <li>
              <a href="#copilot" className="hover:text-slate-950 transition-colors">
                Copilot Modes
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="hover:text-slate-950 transition-colors">
                How It Works
              </a>
            </li>
            <li>
              <a href="#performance" className="hover:text-slate-950 transition-colors">
                Performance
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-900 font-semibold">
            Supported Sources
          </p>
          <ul className="mt-3 space-y-2 text-slate-600">
            <li>PostgreSQL, MySQL &amp; Oracle</li>
            <li>PDF Document Collections</li>
            <li>Web Research</li>
            <li>Read-Only Protection</li>
          </ul>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-900 font-semibold">
            Account
          </p>
          <ul className="mt-3 space-y-2 text-slate-600">
            <li>
              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="hover:text-slate-950 transition-colors cursor-pointer"
              >
                Sign In
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onOpenAuth("signup")}
                className="hover:text-slate-950 transition-colors cursor-pointer"
              >
                Create Account
              </button>
            </li>
            <li>
              <Link href="/home" className="hover:text-slate-950 transition-colors">
                Dashboard
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-200 py-5 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>© {new Date().getFullYear()} KeloStats. All rights reserved.</span>
          <span>Databases to Presentation-Ready Dashboards</span>
        </div>
      </div>
    </footer>
  );
}

export default function KelostatsSite() {
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode | null>(null);
  const {
    activeCategory,
    setActiveCategory,
    selectedGuide,
    setSelectedGuide,
    filteredGuides,
    prevGuide,
    nextGuide,
  } = useGuideReader();

  const openAuthModal = (mode: AuthModalMode) => {
    setSelectedGuide(null);
    setAuthModalMode(mode);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#111111] flex flex-col selection:bg-[#FFEAE9] selection:text-[#111111]">
      <LandingHeader onOpenAuth={openAuthModal} />

      <main className="flex-1">
        <HeroSection onOpenAuth={openAuthModal} />
        <CapabilitiesMarquee />
        <WhyKelostatsSection />
        <CopilotShowcaseSection onOpenAuth={openAuthModal} />
        <HowItWorksSection />
        <GuidesSection
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          guides={filteredGuides}
          onSelectGuide={setSelectedGuide}
        />
        <MetricsSection />
        <ClosingCtaSection onOpenAuth={openAuthModal} />
      </main>

      <LandingFooter onOpenAuth={openAuthModal} />

      {selectedGuide && (
        <GuideReaderModal
          guide={selectedGuide}
          prevGuide={prevGuide}
          nextGuide={nextGuide}
          onSelectGuide={setSelectedGuide}
          onClose={() => setSelectedGuide(null)}
        />
      )}

      {authModalMode && (
        <AuthModal
          mode={authModalMode}
          onModeChange={(nextMode) => setAuthModalMode(nextMode)}
          onClose={() => setAuthModalMode(null)}
        />
      )}
    </div>
  );
}
