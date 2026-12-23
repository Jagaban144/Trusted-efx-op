import React from 'react';
import {
  ArrowRight,
  Lock,
  ShieldCheck,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { CurrencyCode, MarketQuotes } from '../types/broker';
import { formatFiat } from '../utils/brokerMath';

interface LandingPageProps {
  quotes: MarketQuotes;
  currency: CurrencyCode;
  isSignedIn: boolean;
  onOpenLogin: () => void;
  onOpenSignup?: () => void;
  onEnterDashboard: () => void;
}

export function LandingPage({
  quotes,
  currency,
  isSignedIn,
  onOpenLogin,
  onOpenSignup,
  onEnterDashboard,
}: LandingPageProps) {
  const primaryAction = isSignedIn ? onEnterDashboard : onOpenLogin;
  const signupAction = isSignedIn ? onEnterDashboard : onOpenSignup || onOpenLogin;
  const primaryLabel = isSignedIn ? 'Open Dashboard' : 'Sign In';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0A192F] flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-6">
          <a
            href="#top"
            className="inline-flex items-center gap-2 font-display text-sm sm:text-lg font-bold tracking-tight text-[#0A192F] whitespace-nowrap min-w-0"
          >
            <img
              src="/logo-trustedefx.svg"
              alt=""
              className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg shrink-0"
            />
            <span className="truncate">TrustedEfx Option</span>
          </a>

          <nav aria-label="Landing" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#about" className="hover:text-[#0A192F] transition-colors whitespace-nowrap shrink-0">
              About
            </a>
            <a href="#banking" className="hover:text-[#0A192F] transition-colors whitespace-nowrap shrink-0">
              Banking
            </a>
            <a href="#community" className="hover:text-[#0A192F] transition-colors whitespace-nowrap shrink-0">
              Sports &amp; Impact
            </a>
            <a href="#team" className="hover:text-[#0A192F] transition-colors whitespace-nowrap shrink-0">
              Team
            </a>
            <a href="#testimonials" className="hover:text-[#0A192F] transition-colors whitespace-nowrap shrink-0">
              Reviews
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {!isSignedIn && (
              <button
                type="button"
                onClick={primaryAction}
                className="px-2.5 sm:px-3.5 py-2 min-h-[38px] sm:min-h-[40px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0A192F] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                {primaryLabel}
              </button>
            )}
            <button
              type="button"
              onClick={signupAction}
              className="px-3 sm:px-4 py-2 min-h-[38px] sm:min-h-[40px] rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {isSignedIn ? (
                'Open Dashboard'
              ) : (
                <>
                  <span className="sm:hidden">Sign Up</span>
                  <span className="hidden sm:inline">Create Account</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 sm:pt-10 sm:pb-14">
          <div className="relative overflow-hidden rounded-3xl bg-[#0A192F] text-white shadow-[0_12px_32px_rgba(10,25,47,0.16)]">
            <img
              src="/src/assets/images/broker_hero_navy_1797860876253.jpg"
              alt="Minimalist dark navy financial architecture facade"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-60"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#0A192F]/96 via-[#0A192F]/84 to-[#003580]/42"
            />

            <div className="relative z-10 px-6 py-14 sm:px-10 sm:py-20 lg:px-14 lg:py-24 max-w-2xl">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-blue-200/90 font-mono tabular-nums">
                <span className="whitespace-nowrap">BTC {formatFiat(quotes.BTC.priceUsd, currency)}</span>
                <span className="opacity-50 hidden sm:inline" aria-hidden="true">·</span>
                <span className="whitespace-nowrap">ETH {formatFiat(quotes.ETH.priceUsd, currency)}</span>
                <span className="opacity-50 hidden sm:inline" aria-hidden="true">·</span>
                <span className="whitespace-nowrap">PYUSD $1.00</span>
              </div>

              <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight text-white [text-wrap:balance]">
                Private banking and multi-asset vaults, unified.
              </h1>

              <p className="mt-5 text-base sm:text-lg text-slate-200/90 leading-relaxed max-w-xl">
                Manage checking, reserve savings, Capitec &amp; SWIFT international wires,{' '}
                <span className="whitespace-nowrap">W-OTP</span> protected debits, and unified BTC, ETH &amp; PYUSD ledger history in one workspace.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
                <button
                  type="button"
                  onClick={primaryAction}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  {isSignedIn ? 'Go to Dashboard' : 'Sign In'}
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                {!isSignedIn && (
                  <button
                    type="button"
                    onClick={signupAction}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-lg bg-white/12 hover:bg-white/20 text-white border border-white/25 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    Create Account
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Our Story & Milestones (Founded 2020) */}
        <section id="about" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-4">
              <p className="font-mono text-xs uppercase tracking-wider text-[#0066FF]">
                Established in 2020
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight [text-wrap:balance]">
                Built since 2020 on clarity, care, and lasting client trust.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                TrustedEfx Option was created in 2020 with a straightforward mission: bring everyday private banking, global transfers, and digital asset tracking together in one calm, reliable place. Over the past six years, our team has focused on clear statements, responsive human support, multi-currency access across five major currencies, and extra verification steps that put account safety first.
              </p>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                From helping families organize long-term savings to giving independent professionals a clean audit trail for international wires, everything we have built centers on treating every client account with diligence and respect.
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-2 gap-4">
              <div className="card-elevated rounded-2xl p-5 sm:p-6">
                <p className="font-display text-3xl font-bold text-[#0A192F] tabular-nums">2020</p>
                <p className="mt-1 text-sm font-medium text-[#003580]">Year Founded</p>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Launched to simplify multi-currency banking and unified asset records.
                </p>
              </div>
              <div className="card-elevated rounded-2xl p-5 sm:p-6">
                <p className="font-display text-3xl font-bold text-[#0A192F] tabular-nums">6+ yrs</p>
                <p className="mt-1 text-sm font-medium text-[#003580]">Steady Growth</p>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Continuous platform improvements driven directly by client feedback.
                </p>
              </div>
              <div className="card-elevated rounded-2xl p-5 sm:p-6">
                <p className="font-display text-3xl font-bold text-[#0A192F] tabular-nums">5</p>
                <p className="mt-1 text-sm font-medium text-[#003580]">Global Currencies</p>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Instant display across USD, EUR, GBP, ZAR, and NGN alongside digital assets.
                </p>
              </div>
              <div className="card-elevated rounded-2xl p-5 sm:p-6">
                <p className="font-display text-3xl font-bold text-[#0A192F] tabular-nums">24/7</p>
                <p className="mt-1 text-sm font-medium text-[#003580]">Ledger Visibility</p>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Clear approvals, exportable CSV/JSON records, and dedicated account care.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              { year: '2020', title: 'Platform Launch', desc: 'Created our core private checking, savings, and unified ledger workspace.' },
              { year: '2022', title: 'Global Rails Added', desc: 'Expanded multi-currency display and international wire tracking for clients abroad.' },
              { year: '2024', title: 'Community & Sports', desc: 'Rolled out youth athletics support, charity runs, and financial literacy sessions.' },
              { year: '2026', title: 'Enhanced Protection', desc: 'Introduced streamlined multi-method deposits, verification, and W-OTP safeguards.' },
            ].map((item) => (
              <div key={item.year} className="rounded-xl border border-slate-200/90 bg-white p-5">
                <p className="font-mono text-xs font-semibold text-[#0066FF]">{item.year}</p>
                <h3 className="mt-1 font-display text-base font-semibold text-[#0A192F]">{item.title}</h3>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Three Unified Pillars */}
        <section id="banking" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight [text-wrap:balance]">
              Checking, global wires, and digital asset trading under one roof.
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
              Every balance adjustment and outbound debit writes atomically with an immutable reference code and clear audit trail.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="card-elevated rounded-2xl p-6 space-y-2.5">
              <p className="font-mono text-xs text-[#0066FF]">01.</p>
              <h3 className="font-display text-lg font-semibold text-[#0A192F]">
                Checking, Savings &amp; Brokerage Cash
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Separate everyday checking, reserve savings, and brokerage cash balances with instant internal transfers across accounts.
              </p>
            </div>

            <div className="card-elevated rounded-2xl p-6 space-y-2.5">
              <p className="font-mono text-xs text-[#0066FF]">02.</p>
              <h3 className="font-display text-lg font-semibold text-[#0A192F]">
                Capitec, SWIFT &amp; W-OTP Protection
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Route deposits and withdrawals across Bank, Capitec Instant EFT, and SWIFT rails with 2-step W-OTP confirmation on outbound debits.
              </p>
            </div>

            <div className="card-elevated rounded-2xl p-6 space-y-2.5">
              <p className="font-mono text-xs text-[#0066FF]">03.</p>
              <h3 className="font-display text-lg font-semibold text-[#0A192F]">
                BTC, ETH &amp; PYUSD Vaults
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Trade Bitcoin, Ethereum, and 1:1 PayPal USD (PYUSD) using live or reference quotes, unified history filters, and CSV/JSON exports.
              </p>
            </div>
          </div>
        </section>

        {/* Wires & Vaults Split Showcase */}
        <section id="vaults" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div id="wires" className="card-elevated rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 h-64 lg:h-full overflow-hidden bg-slate-100">
              <img
                src="/src/assets/images/wallet_vault_surface_1797860876482.jpg"
                alt="Frosted sapphire glass panels beside cool white stone and brushed steel"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
              <p className="text-xs text-slate-500">Multi-currency banking &amp; vault routing</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight [text-wrap:balance]">
                One ledger for USD, EUR, GBP, ZAR, NGN, BTC, ETH &amp; PYUSD.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                Save Capitec, SWIFT, card, and crypto destination nicknames safely, switch display currencies instantly, and export verifiable ledger statements anytime.
              </p>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={primaryAction}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] text-white text-sm font-medium transition-colors"
                >
                  {isSignedIn ? 'Open Banking & Wires' : 'Sign In to Open Banking'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Security Section */}
        <section id="security" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-14 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight [text-wrap:balance]">
                Per-owner account isolation with W-OTP debit guards.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Every banking account, vault balance, transaction record, and saved destination belongs strictly to your verified Google account.
              </p>

              <ul className="space-y-3 text-sm text-slate-700 pt-1">
                <li className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#0066FF] mt-0.5 shrink-0" aria-hidden="true" />
                  <span>Google-verified login backed by per-owner Firestore security rules and immutable ledger rows.</span>
                </li>
                <li className="flex items-start gap-3">
                  <Lock className="w-4 h-4 text-[#0066FF] mt-0.5 shrink-0" aria-hidden="true" />
                  <span>Never enter real bank account numbers, card digits, or crypto wallet seed phrases.</span>
                </li>
              </ul>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={primaryAction}
                  className="px-5 py-2.5 min-h-[42px] rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-sm font-medium transition-colors"
                >
                  {isSignedIn ? 'Return to Dashboard' : 'Sign In to Your Account'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-3xl overflow-hidden bg-slate-100 h-72 lg:h-[360px] shadow-[0_6px_20px_rgba(10,25,47,0.08)]">
              <img
                src="/src/assets/images/landing_private_desk_1797861511922.jpg"
                alt="Serene modern private wealth desk in soft blue morning light"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>
        {/* Sports & Community Impact */}
        <section id="community" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="card-elevated rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch bg-[#0A192F] text-white">
            <div className="lg:col-span-5 p-7 sm:p-10 flex flex-col justify-center bg-[#0A192F]">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-blue-300">
                <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Sports &amp; Community</span>
              </div>
              <h2 className="mt-3 font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight [text-wrap:balance]">
                Backing local athletes, teamwork, and everyday opportunity.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-200/90 leading-relaxed">
                Since 2020, TrustedEfx Option has invested time and resources beyond finance — cheering on grassroots sports, sponsoring youth equipment drives, and helping young people learn discipline both on the field and in their personal finances.
              </p>
            </div>
            <div className="lg:col-span-7 p-7 sm:p-10 bg-white text-[#0A192F] grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[
                {
                  title: 'Youth Football & Track Clinics',
                  desc: 'Funding kits, coaching sessions, and safe community pitches so promising young athletes can train year-round.',
                },
                {
                  title: 'Annual Charity Road Runs',
                  desc: 'Hosting wellness races and fun runs that bring families together and raise support for neighborhood health programs.',
                },
                {
                  title: 'Financial Literacy for Athletes',
                  desc: 'Practical workshops teaching students and emerging players how to save, budget, and plan for life after sport.',
                },
                {
                  title: 'Local Team Sponsorships',
                  desc: 'Partnering with amateur clubs and school leagues to celebrate sportsmanship, inclusion, and teamwork.',
                },
              ].map((s) => (
                <div key={s.title} className="space-y-1.5">
                  <h3 className="font-display text-base font-semibold text-[#0A192F]">{s.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Our People / Workers */}
        <section id="team" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#0066FF]">
                <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Our People</span>
              </div>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight [text-wrap:balance]">
                Dedicated specialists behind every account.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
                Our operations, security, and community teams work together every day to keep accounts clear, responsive, and dependable.
              </p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                initials: 'DO',
                name: 'David Okafor',
                role: 'CEO & Co-Founder',
                bio: 'Founded TrustedEfx Option in 2020 to champion transparent multi-currency banking and long-term client trust.',
                bg: 'bg-[#0A192F]',
              },
              {
                initials: 'HL',
                name: 'Hannah Lindqvist',
                role: 'Head of Client Operations',
                bio: 'Leads onboarding, verification reviews, and timely support across global transfers and accounts.',
                bg: 'bg-[#003580]',
              },
              {
                initials: 'SM',
                name: 'Samuel Mensah',
                role: 'Lead Security Engineer',
                bio: 'Oversees account isolation, W-OTP verification flows, and resilient ledger reliability.',
                bg: 'bg-[#0066FF]',
              },
              {
                initials: 'CB',
                name: 'Claire Beaumont',
                role: 'Sports & Community Lead',
                bio: 'Directs grassroots sports sponsorships, charity runs, and youth financial education programs.',
                bg: 'bg-[#1D4ED8]',
              },
            ].map((member) => (
              <div key={member.name} className="card-elevated rounded-2xl p-6 flex flex-col">
                <div
                  className={`w-12 h-12 rounded-xl ${member.bg} text-white font-display font-semibold text-base flex items-center justify-center shrink-0`}
                  aria-hidden="true"
                >
                  {member.initials}
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-[#0A192F]">{member.name}</h3>
                <p className="text-xs font-medium text-[#0066FF] mt-0.5">{member.role}</p>
                <p className="mt-3 text-xs text-slate-600 leading-relaxed flex-1">{member.bio}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Client Testimonials */}
        <section id="testimonials" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 sm:pt-10 sm:pb-20">
          <div className="max-w-xl">
            <p className="font-mono text-xs uppercase tracking-wider text-[#0066FF]">
              Client Voices
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight [text-wrap:balance]">
              What clients say about working with us.
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                quote:
                  'Everything sits cleanly in one place — checking, savings, and digital assets — with clear reference numbers on every transfer. Support always responds warmly and promptly.',
                author: 'Marcus Bennett',
                meta: 'Business Owner · London',
              },
              {
                quote:
                  'I appreciate the step-by-step verification and W-OTP protection before any withdrawal moves. Seeing our full history sorted by year makes budgeting straightforward.',
                author: 'Nadia Patel',
                meta: 'Private Client · Johannesburg',
              },
              {
                quote:
                  'TrustedEfx Option has grown thoughtfully since 2020. Switching between currencies is effortless, and knowing the team supports local youth sports makes me proud to stay.',
                author: 'Thomas Nguyen',
                meta: 'Independent Consultant · Toronto',
              },
            ].map((item) => (
              <figure key={item.author} className="card-elevated rounded-2xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex items-center gap-1 text-[#0066FF]" aria-label="5 out of 5 stars">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-[#0066FF]" aria-hidden="true" />
                    ))}
                  </div>
                  <blockquote className="text-sm text-slate-700 leading-relaxed">
                    &ldquo;{item.quote}&rdquo;
                  </blockquote>
                </div>
                <figcaption className="pt-3 border-t border-slate-100">
                  <p className="text-sm font-semibold text-[#0A192F]">{item.author}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.meta}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500">
          <span>
            TrustedEfx Option · Private banking &amp; multi-asset ledger
          </span>
          <button type="button" onClick={primaryAction} className="hover:text-[#0A192F] transition-colors shrink-0">
            {isSignedIn ? 'Dashboard' : 'Sign in'}
          </button>
        </div>
      </footer>
    </div>
  );
}
