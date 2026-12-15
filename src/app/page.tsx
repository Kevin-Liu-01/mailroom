import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowDown, ArrowRight, BadgeDollarSign, BrainCircuit, Coins, Gauge, History, KeyRound, Lock, LogOut, Search, ShieldAlert, ShieldCheck, Tags, Trash2, Undo2, Workflow } from "lucide-react";
import { auth } from "@/auth";
import { Analytics } from "@/components/Analytics";
import { GmailMark } from "@/components/GmailMark";
import { SignInButton } from "@/components/SignInButton";
import { HeroScene } from "@/components/landing/HeroScene";
import { RunFlow } from "@/components/landing/RunFlow";
import { SearchDiagram } from "@/components/landing/SearchDiagram";
import { SortedWord } from "@/components/landing/SortedWord";
import { TrashDiagram } from "@/components/landing/TrashDiagram";
import { JudgmentCard } from "@/components/landing/JudgmentCard";
import { JevCard } from "@/components/landing/JevCard";
import { ClosingBand } from "@/components/landing/ClosingBand";
import { Figure, FitLine, Section, emWidth } from "@/components/landing/Section";
import { LabelGrid } from "@/components/landing/LabelGrid";
import { HatchArt, SafeArt, StaysArt, UnpluggedArt } from "@/components/landing/TrustArt";
import { defaultPolicy } from "@/lib/policy/schema";
import { ESTIMATED_TOKENS_PER_MESSAGE, USD_PER_INPUT_TOKEN } from "@/lib/ai/triage";
import { pageMetadata, siteJsonLd } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata("/");

const after = "mt-6 max-w-[60ch] text-[clamp(16px,1.3vw,18px)] leading-snug text-muted";
// "Gmail" in Google Sans Flex at the hero's weight: 2.754em measured in the browser, rounded up so the line never overflows.
const GMAIL_EM = 2.76;
// "Your " and ", now sorted." in Camber, the Gmail M (0.88em plus its margins), and "Gmail" in Google Sans Flex.
const HERO_EM = emWidth("Your ") + 1.08 + GMAIL_EM + emWidth(", now sorted.");
const CLAIMS: { icon: LucideIcon; text: string; Art: () => ReactNode }[] = [
  { icon: Lock, text: "Message bodies never leave Google.", Art: StaysArt },
  { icon: KeyRound, text: "Mailroom encrypts tokens at rest.", Art: SafeArt },
  { icon: History, text: "Trash keeps mail for 30 days.", Art: HatchArt },
  { icon: LogOut, text: "Disconnect deletes everything.", Art: UnpluggedArt },
];
// Hairlines between the cells of a two-by-two panel: one rule between the columns and one between the rows.
const CLAIM_RULES = ["", "border-t border-line sm:border-l sm:border-t-0", "border-t border-line", "border-t border-line sm:border-l"];

export default async function Landing({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();
  const { error } = await searchParams;
  const policy = defaultPolicy();
  const perThousand = 1000 * ESTIMATED_TOKENS_PER_MESSAGE * USD_PER_INPUT_TOKEN;
  const cta = session?.user
    ? <Link href="/app" className="btn-primary btn-lg"><GmailMark size={18} /> Open Dashboard <ArrowRight size={18} aria-hidden="true" /></Link>
    : <SignInButton label="Connect Gmail" className="btn-primary btn-lg" />;
  // The largest run the default policy allows, judged in full, against the cap: the cap is a ceiling a run never nears.
  const fullRun = policy.ai.maxMessagesPerRun * ESTIMATED_TOKENS_PER_MESSAGE * USD_PER_INPUT_TOKEN;
  const runShare = fullRun / policy.ai.budgetUsdPerRun;
  const costs: { icon: LucideIcon; n: string; t: string; meter?: ReactNode }[] = [
    { icon: BadgeDollarSign, n: "$0", t: "for every rule, every day" },
    { icon: Coins, n: `$${perThousand.toFixed(2)}`, t: "per 1,000 emails judged" },
    {
      icon: Gauge, n: `$${policy.ai.budgetUsdPerRun.toFixed(2)}`, t: "cap per run, which you can change",
      meter: (
        <div className="mt-6" title={`A full run of ${policy.ai.maxMessagesPerRun} emails costs $${fullRun.toFixed(4)}, ${(runShare * 100).toFixed(1)}% of the cap`}>
          <span className="meter"><i style={{ width: `${Math.max(runShare * 100, 1.5)}%` }} /></span>
          <p className="m-0 mt-2.5 text-[13.5px] text-muted">A full run of <b className="mono text-ink">{policy.ai.maxMessagesPerRun}</b> emails costs <b className="mono text-ink">${fullRun.toFixed(2)}</b>.</p>
        </div>
      ),
    },
  ];

  return (
    <>
      {/* React writes a script's text as is (only `</script` is escaped), so the JSON needs no innerHTML */}
      <script type="application/ld+json">{siteJsonLd()}</script>
      <section id="hero" className="relative">
        <div className="dither" aria-hidden="true" />
        <div className="column relative pb-[clamp(56px,7vw,112px)] pt-[clamp(36px,5vw,80px)]">
          <FitLine as="h1" em={HERO_EM} min={22} max={128} fill={99} label="Your Gmail, now sorted.">
            Your <GmailMark className="ml-[.04em] mr-[.16em] inline-block h-[.88em] w-[.88em] align-[-.1em]" /><span className="gmail-word">Gmail</span>, now <SortedWord />.
          </FitLine>
          {error === "scope" ? (
            <p className="panel mb-0 mt-8 max-w-[560px] text-[15px]">Sign in again and leave both Gmail boxes checked. If Google says the app is unverified, click Advanced, then Go to mailroom. Mailroom never sends or deletes anything.</p>
          ) : null}
          <div className="mt-10 grid items-center gap-x-14 gap-y-12 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.1fr)]">
            <div>
              <div className="flex flex-wrap gap-3">
                {cta}
                <a href="#how" className="btn btn-lg">How It Works <ArrowDown size={18} aria-hidden="true" /></a>
              </div>
              <p className="m-0 mt-6 flex items-start gap-2.5 text-[16px]"><Undo2 size={17} className="mt-[4px] shrink-0" aria-hidden="true" />Every run previews first and can be undone.</p>
              {session?.user ? null : (
                <p className="mb-0 mt-3 flex max-w-[440px] items-start gap-2.5 text-[13.5px] leading-relaxed text-muted"><ShieldAlert size={17} className="mt-[2px] shrink-0" aria-hidden="true" /><span>Google has not verified Mailroom, so sign-in shows a warning. Click Advanced, then Go to mailroom. Jev runs on your own TypeSafe key, or you can <a href="https://github.com/Kevin-Liu-01/mailroom" className="underline" target="_blank" rel="noreferrer">run your own copy</a>.</span></p>
              )}
            </div>
            <HeroScene />
          </div>
        </div>
      </section>

      <Section id="how" icon={Workflow} title="Rules run first."><RunFlow /></Section>

      <Section id="search" icon={Search} title="Ask in plain words."><SearchDiagram /></Section>

      <Section id="trash" icon={Trash2} title="Decide sender by sender." lede="Jev scores every sender, and your click becomes a standing rule."><TrashDiagram /></Section>

      <Section id="policy" icon={Tags} title="Mail lands in thirteen labels.">
        <LabelGrid policy={policy} />
        <p className={after}>Mailroom never sends mail, never unsubscribes and never deletes anything for good. Trash rules never touch work, people or money.</p>
      </Section>

      <Section id="ai" icon={BrainCircuit} title="Jev answers five questions." lede="Mailroom caches every judgment, so each email is judged once.">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-5">
          <div className="lg:sticky lg:top-[88px]"><JevCard /></div>
          <JudgmentCard />
        </div>
      </Section>

      <Section id="cost" icon={Coins} title="Rules are free." lede="Judgments cost cents, and you set the cap.">
        <ul className="panel-flush m-0 grid list-none p-0 sm:grid-cols-3">
          {costs.map(({ icon: Icon, n, t, meter }, i) => (
            <li key={t} className={`px-6 py-8 lg:px-8 lg:py-11 ${i ? "border-t border-line sm:border-l sm:border-t-0" : ""}`}>
              <span className="tile" aria-hidden="true"><Icon size={20} /></span>
              <div className="num mt-7 text-[clamp(48px,6vw,88px)] leading-none"><Figure value={n} /></div>
              <div className="mt-4 text-[16px] text-muted">{t}</div>
              {meter}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="trust" icon={ShieldCheck} title="Your mail stays in Google.">
        <ul className="panel-flush m-0 grid list-none p-0 sm:grid-cols-2">
          {CLAIMS.map(({ icon: Icon, text, Art }, i) => (
            <li key={text} className={`flex flex-col-reverse gap-6 px-6 py-8 lg:px-8 lg:py-10 xl:flex-row xl:items-center xl:justify-between xl:gap-10 ${CLAIM_RULES[i]}`}>
              <div className="display flex min-w-0 items-start gap-5 text-[clamp(20px,2.1vw,30px)] leading-tight">
                <span className="tile" aria-hidden="true"><Icon size={20} /></span>
                <span className="min-w-0 pt-[calc((40px-1.25em)/2)]">{text}</span>
              </div>
              <div className="w-full max-w-[190px] shrink-0 sm:max-w-[220px] xl:w-[220px]"><Art /></div>
            </li>
          ))}
        </ul>
        <p className={after}>Google caps unverified apps like Mailroom at 100 users.</p>
      </Section>

      <ClosingBand cta={cta} />
      <Analytics />
    </>
  );
}
