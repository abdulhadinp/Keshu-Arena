import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ClerkProvider, SignIn, SignUp, useClerk, useUser } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import {
   Activity, ArrowLeft, ArrowRight, BadgeCheck, Check,
  CheckCircle2, CircleAlert, Clock3, Coins, Crosshair, FileImage,
   Gamepad2, LayoutDashboard, LogOut, Map, Menu, Pencil, Plus, RefreshCw, Shield,
  ShieldAlert, Swords, Trophy, Upload, Users, X,
} from 'lucide-react';
import {
  getGetAdminOverviewQueryKey, getGetPaymentProofQueryKey, getGetTournamentLeaderboardQueryKey,
  getGetTournamentPaymentQrQueryKey, getGetTournamentQueryKey, getListAdminRegistrationsQueryKey,
  getHealthCheckQueryKey, getListAdminTournamentsQueryKey, getListMyRegistrationsQueryKey, getListTournamentCheckInsQueryKey,
   getListTournamentsQueryKey, getGetMyPlayerProfileQueryKey, getListMyTeamsQueryKey,
   useGetMyPlayerProfile, useSaveMyPlayerProfile, useListMyTeams, useCreateMyTeam, useUpdateMyTeam, useDeleteMyTeam,
   useCreateRegistration, useCreateTournament, useCreateTournamentMap,
  useGetAdminOverview, useGetPaymentProof, useGetTournament, useGetTournamentLeaderboard,
  useGetTournamentPaymentQr, useListAdminRegistrations, useListAdminTournaments,
  useListMyRegistrations, useListTournamentCheckIns, useListTournaments, useHealthCheck, useRequestUploadUrl,
  useReviewRegistration, useSaveMapResults, useSubmitPaymentProof, useUpdateTournament, useUpdateTournamentMap,
  useVerifyPlayerCheckIn,
} from '@workspace/api-client-react';
import type {
  AdminRegistration, AdminTournament, LeaderboardEntry, MapResult, MyRegistration,
   RegistrationInput, Tournament, TournamentInput, PlayerTeam, PlayerTeamInput,
} from '@workspace/api-client-react';
import { Link, Redirect, Route, Switch, Router as WouterRouter, useLocation, useParams } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import type { ReactNode, FormEvent } from 'react';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 20_000, refetchOnWindowFocus: false } },
});
const clerkPubKey = publishableKeyFromHost(window.location.hostname, import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const stripBase = (path: string) => basePath && path.startsWith(basePath) ? path.slice(basePath.length) || '/' : path;
if (!clerkPubKey) throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY');

const appearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#e65b3c', colorForeground: '#202938', colorMutedForeground: '#68707b',
    colorDanger: '#b9382d', colorBackground: '#fffdf7', colorInput: '#fffdf7',
    colorInputForeground: '#202938', colorNeutral: '#202938', fontFamily: 'DM Sans',
    borderRadius: '0.8rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-[#fffdf7] rounded-2xl w-[440px] max-w-full overflow-hidden shadow-xl',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-[#202938] font-bold',
    headerSubtitle: 'text-[#68707b]',
    socialButtonsBlockButtonText: 'text-[#202938] font-semibold',
    formFieldLabel: 'text-[#202938] font-semibold',
    footerActionLink: 'text-[#d84f32] font-semibold',
    footerActionText: 'text-[#68707b]',
    dividerText: 'text-[#68707b]',
    identityPreviewEditButton: 'text-[#d84f32]',
    formFieldSuccessText: 'text-[#327b67]',
    alertText: 'text-[#202938]',
    logoBox: 'mb-2',
    logoImage: 'rounded-md',
    socialButtonsBlockButton: 'border-[#ded9ce] rounded-xl',
    formButtonPrimary: 'bg-[#e65b3c] hover:bg-[#ce4b30] text-white rounded-xl',
    formFieldInput: 'bg-[#fffdf7] border-[#ded9ce] rounded-xl',
    footerAction: 'text-[#68707b]',
    dividerLine: 'bg-[#ded9ce]',
    alert: 'rounded-xl',
    otpCodeFieldInput: 'border-[#ded9ce] rounded-lg',
    formFieldRow: 'mb-4',
    main: 'gap-5',
  },
};

function cx(...classes: (string | false | null | undefined)[]) { return classes.filter(Boolean).join(' '); }
function money(value?: number | null) { return `NPR ${Number(value || 0).toLocaleString('en-IN')}`; }
function when(value?: string | null, options?: Intl.DateTimeFormatOptions) {
  if (!value) return 'To be announced';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-NP', options || { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
function dateTimeLocal(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
function getError(error: unknown) {
  const err = error as { status?: number; message?: string; response?: { status?: number; data?: { error?: string } } };
  const status = err?.status || err?.response?.status;
  const message = err?.response?.data?.error || err?.message || 'Something went wrong. Please try again.';
  return { status, message };
}
function Button({ children, onClick, variant = 'primary', type = 'button', disabled, className = '', testId }: {
  children: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'quiet' | 'danger'; type?: 'button' | 'submit';
  disabled?: boolean; className?: string; testId?: string;
}) {
  return <button type={type} onClick={onClick} disabled={disabled} data-testid={testId} className={cx(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50',
    variant === 'primary' && 'bg-primary text-primary-foreground hover:-translate-y-0.5 hover:brightness-95',
    variant === 'secondary' && 'border border-border bg-card text-foreground hover:bg-muted',
    variant === 'quiet' && 'text-muted-foreground hover:bg-muted hover:text-foreground',
    variant === 'danger' && 'bg-destructive text-destructive-foreground hover:brightness-95',
    className,
  )}>{children}</button>;
}
function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="grid gap-1.5 text-sm font-semibold text-foreground">{label}{children}{hint && <span className="text-xs font-normal text-muted-foreground">{hint}</span>}</label>;
}
const inputClass = 'min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm font-medium outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 placeholder:text-muted-foreground/65';
function StatusPill({ status }: { status: string }) {
  const style = status === 'open' || status === 'approved' || status === 'completed' ? 'bg-[#e1f0e8] text-[#27634f]'
    : status === 'pending_review' || status === 'live' ? 'bg-[#fff0c8] text-[#785b13]'
    : status === 'rejected' || status === 'cancelled' ? 'bg-[#f8e1dc] text-[#a43e2d]'
    : 'bg-muted text-muted-foreground';
  return <span data-testid={`status-${status}`} className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[.08em] ${style}`}>{status.replaceAll('_', ' ')}</span>;
}
function Wordmark({ compact = false, href = '/', className = '' }: { compact?: boolean; href?: string; className?: string }) {
  return <Link href={href} data-testid="link-home" className={cx('flex items-center gap-2.5', className)}>
    <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-primary text-white"><Crosshair size={21} strokeWidth={2.4} /></span>
    {!compact && <span className="leading-tight"><b className="font-display block text-[17px] tracking-tight">KESHŪ</b><small className="font-mono text-[9px] font-bold tracking-[.19em] text-muted-foreground">TOURNAMENTS</small></span>}
  </Link>;
}
function SiteHeader() {
  const { isSignedIn } = useUser();
  const { signOut } = useClerk();
  const [menu, setMenu] = useState(false);
  const links = <><Link href="/" className="nav-link">Find events</Link>{isSignedIn && <><Link href="/my-entries" className="nav-link">My entries</Link><Link href="/my-teams" className="nav-link">My teams</Link></>}
    {isSignedIn && <button className="nav-link" onClick={() => signOut({ redirectUrl: basePath || '/' })} data-testid="button-sign-out"><LogOut size={15} /> Sign out</button>}</>;
  return <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-xl">
    <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-7">
      <Wordmark />
      <nav className="hidden items-center gap-8 md:flex">{links}</nav>
      <div className="hidden items-center gap-2 md:flex">
        {isSignedIn ? <div className="flex items-center gap-2"><Link className="rounded-xl px-3 py-2.5 text-sm font-bold text-foreground hover:bg-muted" href="/my-teams" data-testid="link-my-teams">My teams</Link><Link className="button-link" href="/my-entries" data-testid="link-my-entries"><Users size={16} /> My entries</Link></div>
          : <><Link className="rounded-xl px-4 py-2.5 text-sm font-bold text-foreground hover:bg-muted" href="/sign-in" data-testid="link-sign-in">Sign in</Link><Link className="button-link" href="/sign-up" data-testid="link-sign-up">Join the lobby <ArrowRight size={15} /></Link></>}
      </div>
      <button className="grid h-10 w-10 place-items-center rounded-xl border border-border md:hidden" onClick={() => setMenu(!menu)} aria-label="Toggle navigation" data-testid="button-mobile-menu">{menu ? <X size={19} /> : <Menu size={19} />}</button>
    </div>
    {menu && <div className="border-t border-border bg-background px-5 py-4 md:hidden"><nav className="flex flex-col gap-3">{links}
      {!isSignedIn && <><Link href="/sign-in" className="nav-link">Sign in</Link><Link href="/sign-up" className="button-link w-full">Join the lobby</Link></>}
    </nav></div>}
  </header>;
}
function SiteFooter() {
  return <footer className="mt-20 border-t border-border bg-card"><div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between">
    <Wordmark /><p className="text-sm text-muted-foreground">Local lobbies. Real players. Good games.</p>
    <span className="font-mono text-[10px] font-bold tracking-widest text-muted-foreground">NEPAL · FREE FIRE</span>
  </div></footer>;
}
function SiteFrame({ children }: { children: ReactNode }) { return <div className="noise min-h-[100dvh]"><SiteHeader />{children}<SiteFooter /></div>; }
function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[.22em] text-primary">{eyebrow}</p><h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>{description && <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>}</div>{action}</div>;
}
function QueryState({ loading, error, onRetry }: { loading: boolean; error?: unknown; onRetry?: () => void }) {
  if (loading) return <div className="grid gap-4" aria-label="Loading"><div className="skeleton h-32 rounded-2xl" /><div className="skeleton h-32 rounded-2xl" /></div>;
  if (error) return <div className="rounded-2xl border border-[#e4b5a9] bg-[#fff4f0] p-6 text-[#8a3828]" role="alert"><div className="flex items-start gap-3"><CircleAlert className="mt-0.5 shrink-0" /><div><b>We couldn't load this view</b><p className="mt-1 text-sm">{getError(error).message}</p>{onRetry && <Button onClick={onRetry} variant="secondary" className="mt-4 border-[#e4b5a9] text-[#8a3828]"><RefreshCw size={15} /> Try again</Button>}</div></div></div>;
  return null;
}
function EventCard({ tournament }: { tournament: Tournament }) {
  const filled = Math.min(tournament.registeredTeams / Math.max(tournament.maxTeams, 1), 1);
  return <article className="group overflow-hidden rounded-[22px] border border-border bg-card transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_42px_rgba(38,40,45,.10)]" data-testid={`card-tournament-${tournament.id}`}>
    <div className="relative min-h-40 overflow-hidden bg-[#202938] px-5 py-5 text-[#fff9ec] sm:px-6">
      <div className="absolute -right-8 -top-12 h-48 w-48 rounded-full border border-white/10" /><div className="absolute -right-1 top-4 h-32 w-32 rounded-full border border-white/10" />
      <div className="relative flex items-start justify-between gap-4"><span className="rounded-full bg-white/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest">{tournament.mode === 'BR' ? 'BATTLE ROYALE' : 'CLASH SQUAD'}</span><StatusPill status={tournament.status} /></div>
      <h2 className="relative mt-6 max-w-[80%] font-display text-2xl font-bold leading-tight">{tournament.title}</h2>
      <p className="relative mt-1 text-sm text-white/65">{tournament.teamSize === 1 ? 'Solo queue' : `${tournament.teamSize}-player squad`} · {tournament.mapCount} maps</p>
      <Gamepad2 className="absolute bottom-5 right-6 text-[#f5c75a]" size={38} strokeWidth={1.5} />
    </div>
    <div className="p-5 sm:p-6"><p className="line-clamp-2 min-h-10 text-sm leading-5 text-muted-foreground">{tournament.description || 'Gather your squad and take your place in the lobby.'}</p>
      <div className="mt-5 grid grid-cols-2 gap-4 border-b border-border pb-5">
        <div><span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Entry</span><p className="mt-1 font-display text-xl font-bold">{money(tournament.entryFeeNpr)}</p></div>
        <div><span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Starts</span><p className="mt-1 text-sm font-bold">{when(tournament.startsAt, { dateStyle: 'medium' })}</p></div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3"><div className="min-w-0 flex-1"><div className="mb-1.5 flex justify-between text-[11px] text-muted-foreground"><span>{tournament.registeredTeams} of {tournament.maxTeams} teams</span><span>{Math.round(filled * 100)}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-secondary transition-all" style={{ width: `${filled * 100}%` }} /></div></div>
        <Link href={`/tournaments/${tournament.id}`} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground transition hover:brightness-95" data-testid={`link-event-${tournament.id}`}>Event details <ArrowRight size={15} /></Link>
      </div>
    </div>
  </article>;
}
function HomePage() {
  const [mode, setMode] = useState<'all' | 'BR' | 'CS'>('all');
  const health = useHealthCheck({ query: { queryKey: getHealthCheckQueryKey() } });
  const query = useListTournaments(mode === 'all' ? undefined : { mode }, { query: { queryKey: getListTournamentsQueryKey(mode === 'all' ? undefined : { mode }) } });
  const tournaments = query.data || [];
  return <SiteFrame><main className="page-enter mx-auto max-w-7xl px-4 pb-10 pt-7 sm:px-7 sm:pt-12">
    <section className="relative mb-14 overflow-hidden rounded-[28px] bg-[#202938] px-6 py-9 text-[#fff9ed] sm:min-h-[350px] sm:px-12 sm:py-12">
      <div className="absolute inset-0 opacity-50" style={{ backgroundImage: 'radial-gradient(ellipse at 76% 40%, rgba(230,91,60,.28), transparent 35%), radial-gradient(ellipse at 93% 100%, rgba(245,199,90,.16), transparent 30%)' }} />
      <div className="absolute -right-20 -top-28 hidden h-[430px] w-[430px] rounded-full border border-white/10 sm:block" /><div className="absolute right-[-54px] top-[-62px] hidden h-[300px] w-[300px] rounded-full border border-white/10 sm:block" />
      <div className="relative max-w-[600px]"><div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-[10px] font-bold tracking-[.15em] text-[#f5ca69]"><span className="h-1.5 w-1.5 rounded-full bg-[#86c6a0]" /> KESHUWITHSTORY COMMUNITY</div>
        <h1 className="font-display text-[42px] font-bold leading-[.98] tracking-[-.045em] sm:text-[64px]">Drop in.<br /><span className="text-[#f2c45d]">Play for real.</span></h1>
        <p className="mt-5 max-w-md text-sm leading-6 text-white/70 sm:text-base">Your next Free Fire lobby is closer than you think. Join local BR and Clash Squad tournaments with players across Nepal.</p>
        <div className="mt-7 flex flex-wrap items-center gap-3"><a href="#events" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:-translate-y-0.5" data-testid="link-browse-events">Browse tournaments <ArrowRight size={16} /></a><div className="flex items-center gap-2 text-xs font-semibold text-white/65"><Shield size={15} /> Fair play, community run</div></div>
      </div>
      <div className="relative mt-9 grid max-w-lg grid-cols-3 border-t border-white/15 pt-5 sm:absolute sm:bottom-9 sm:right-10 sm:mt-0 sm:w-[340px] sm:border-l sm:border-t-0 sm:pl-7 sm:pt-0">
        <div><p className="font-display text-xl font-bold">NPR</p><span className="text-[10px] text-white/55">local entry fees</span></div><div><p className="font-display text-xl font-bold">BR + CS</p><span className="text-[10px] text-white/55">your favourite modes</span></div><div><p className="font-display text-xl font-bold">Nepal</p><span className="text-[10px] text-white/55">built for our scene</span></div>
      </div>
      <span className="absolute bottom-3 right-5 hidden items-center gap-1.5 font-mono text-[9px] uppercase tracking-widest text-white/40 sm:inline-flex" data-testid="status-service-health"><span className={cx('h-1.5 w-1.5 rounded-full', health.data?.status === 'ok' ? 'bg-[#86c6a0]' : 'bg-white/30')} />{health.data?.status === 'ok' ? 'lobby systems ready' : 'local community tournaments'}</span>
    </section>
    <section id="events" className="scroll-mt-28">
      <PageHeading eyebrow="The upcoming lobby" title="Find your next match" description="Pick your mode, bring your squad, and claim your spot." action={<div className="flex self-start rounded-xl border border-border bg-card p-1">{(['all', 'BR', 'CS'] as const).map(v => <button key={v} onClick={() => setMode(v)} className={cx('rounded-lg px-4 py-2 text-xs font-bold transition', mode === v ? 'bg-[#202938] text-white' : 'text-muted-foreground hover:text-foreground')} data-testid={`filter-${v.toLowerCase()}`}>{v === 'all' ? 'All events' : v}</button>)}</div>} />
      <QueryState loading={query.isLoading} error={query.error} onRetry={() => query.refetch()} />
      {!query.isLoading && !query.error && (tournaments.length ? <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{tournaments.map(t => <EventCard key={t.id} tournament={t} />)}</div>
        : <div className="rounded-[22px] border border-dashed border-border bg-card/70 px-6 py-14 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-muted text-secondary"><Gamepad2 /></div><h2 className="mt-4 font-display text-xl font-bold">No events in this lobby</h2><p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">There are no {mode === 'all' ? '' : `${mode} `}tournaments to show right now. Check back soon for the next drop.</p><Button className="mt-5" variant="secondary" onClick={() => setMode('all')}>Show all events</Button></div>)}
    </section>
    <section className="mt-16 grid gap-4 rounded-[24px] border border-border bg-[#e9e5d9] p-6 sm:grid-cols-3 sm:p-8">
      <div className="sm:col-span-1"><p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-secondary">How to get in</p><h2 className="mt-2 font-display text-2xl font-bold">Three steps.<br />Then game on.</h2></div>
      {[['01', 'Pick an event', 'Choose BR or Clash Squad and check the lobby details.'], ['02', 'Register your squad', 'Add your in-game names and UIDs. One entry per team.'], ['03', 'Confirm payment', 'Pay the entry fee, upload proof, then watch for approval.']].map(([n, title, copy]) => <div key={n} className="border-t border-[#cec8b9] pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0"><span className="font-mono text-xs font-bold text-primary">{n}</span><h3 className="mt-2 font-display text-lg font-bold">{title}</h3><p className="mt-1 text-sm leading-5 text-muted-foreground">{copy}</p></div>)}
    </section>
  </main></SiteFrame>;
}
function TournamentPage() {
  const { tournamentId } = useParams<{ tournamentId: string }>();
  const id = Number(tournamentId);
  const details = useGetTournament(id, { query: { queryKey: getGetTournamentQueryKey(id), enabled: Number.isFinite(id) } });
  const leaderboard = useGetTournamentLeaderboard<LeaderboardEntry[]>(id, { query: { queryKey: getGetTournamentLeaderboardQueryKey(id), enabled: Number.isFinite(id) } });
  const qr = useGetTournamentPaymentQr<Blob>(id, { query: { queryKey: getGetTournamentPaymentQrQueryKey(id), enabled: Number.isFinite(id) && !!details.data?.paymentQrAvailable } });
  const event = details.data;
  const { isSignedIn } = useUser();
  const registration = useCreateRegistration();
  const cache = useQueryClient();
  const profileQuery = useGetMyPlayerProfile({ query: { queryKey: getGetMyPlayerProfileQueryKey(), enabled: registerOpen && isSignedIn } });
  const teamsQuery = useListMyTeams({ query: { queryKey: getListMyTeamsQueryKey(), enabled: registerOpen && isSignedIn } });
  const [registerOpen, setRegisterOpen] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [members, setMembers] = useState<{ gameName: string; uid: string }[]>([]);
  const [submitError, setSubmitError] = useState('');
  const size = event?.teamSize || 1;
  useEffect(() => setMembers(Array.from({ length: size }, () => ({ gameName: '', uid: '' }))), [size, registerOpen]);
  const submit = (e: FormEvent) => {
    e.preventDefault(); if (!event) return;
    setSubmitError('');
    const data: RegistrationInput = { teamName: teamName.trim(), members: members.map(m => ({ gameName: m.gameName.trim(), uid: m.uid.trim() })) };
    registration.mutate({ tournamentId: id, data }, {
      onSuccess: () => { cache.invalidateQueries({ queryKey: getListMyRegistrationsQueryKey() }); cache.invalidateQueries({ queryKey: getGetTournamentQueryKey(id) }); setRegisterOpen(false); setTeamName(''); },
      onError: err => setSubmitError(getError(err).message),
    });
  };
  return <SiteFrame><main className="page-enter mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-7">
    <Link href="/" className="mb-7 inline-flex items-center gap-2 text-sm font-bold text-muted-foreground hover:text-foreground"><ArrowLeft size={16} /> All tournaments</Link>
    <QueryState loading={details.isLoading} error={details.error} onRetry={() => details.refetch()} />
    {event && <><div className="relative overflow-hidden rounded-[26px] bg-[#202938] px-6 py-8 text-white sm:px-10 sm:py-10">
      <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full border border-white/10" /><div className="absolute right-10 top-4 h-44 w-44 rounded-full border border-white/10" />
      <div className="relative flex flex-col gap-8 md:flex-row md:items-end md:justify-between"><div className="max-w-2xl"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-white/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest">{event.mode === 'BR' ? 'BATTLE ROYALE' : 'CLASH SQUAD'}</span><StatusPill status={event.status} /></div><h1 className="mt-5 font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">{event.title}</h1><p className="mt-3 max-w-xl text-sm leading-6 text-white/65">{event.description}</p></div>
        <div className="relative flex flex-wrap gap-2"><div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3"><p className="text-[10px] font-bold uppercase tracking-widest text-white/50">Starts</p><p className="mt-1 text-sm font-bold">{when(event.startsAt, { dateStyle: 'medium', timeStyle: 'short' })}</p></div><div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3"><p className="text-[10px] font-bold uppercase tracking-widest text-white/50">Entry per team</p><p className="mt-1 text-sm font-bold">{money(event.entryFeeNpr)}</p></div></div>
      </div>
    </div>
    <div className="mt-7 grid gap-7 lg:grid-cols-[1fr_340px]">
      <div className="space-y-7">
        <section className="rounded-[22px] border border-border bg-card p-5 sm:p-7"><div className="flex items-center justify-between"><div><p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-primary">The run of show</p><h2 className="mt-1 font-display text-2xl font-bold">Maps & scoring</h2></div><Map className="text-secondary" /></div>
          <div className="mt-5 divide-y divide-border">{event.maps.map((map, i) => <div key={map.id} className="flex items-center gap-4 py-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e9e5d9] font-mono text-xs font-bold text-secondary">{String(i + 1).padStart(2, '0')}</span><div className="flex-1"><h3 className="font-bold">{map.name}</h3><p className="mt-0.5 text-xs text-muted-foreground">{when(map.startsAt)}</p></div><StatusPill status={map.status} /></div>)}
            {!event.maps.length && <p className="py-5 text-sm text-muted-foreground">Map schedule will be posted by the organizer.</p>}</div>
          <div className="mt-5 flex flex-wrap gap-5 border-t border-border pt-5 text-xs text-muted-foreground"><span><b className="text-foreground">{event.killPointValue}</b> points per elimination</span><span><b className="text-foreground">{event.placementPoints.slice(0, 5).join(' · ')}</b> placement points (top 5)</span><span><b className="text-foreground">{event.maxTeams}</b> team capacity</span></div>
        </section>
        <Leaderboard query={leaderboard} />
      </div>
      <aside className="space-y-4">
        <div className="rounded-[22px] border border-border bg-card p-5 sm:p-6"><p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-primary">Get in the game</p><h2 className="mt-2 font-display text-2xl font-bold">{event.status === 'open' ? 'Your spot is waiting.' : 'Event registration'}</h2><p className="mt-2 text-sm leading-5 text-muted-foreground">Register the full roster now. Payment proof can be added after your entry is created.</p>
          <div className="my-5 flex justify-between border-y border-border py-4 text-sm"><span className="text-muted-foreground">Teams registered</span><b>{event.registeredTeams} / {event.maxTeams}</b></div>
          {isSignedIn ? <Button onClick={() => { setRegisterOpen(true); setSubmitError(''); }} disabled={event.status !== 'open' || event.registeredTeams >= event.maxTeams} className="w-full" testId="button-register-team"><Users size={16} /> {event.status === 'open' ? 'Register a team' : `Registration ${event.status}`}</Button>
            : <Link href="/sign-in" className="button-link w-full" data-testid="link-sign-in-to-register">Sign in to register <ArrowRight size={15} /></Link>}
          <p className="mt-3 text-center text-[11px] leading-4 text-muted-foreground">By registering, you agree to follow the event rules and organizer instructions.</p>
        </div>
        <PaymentQr query={qr} available={event.paymentQrAvailable} />
        <div className="rounded-[20px] border border-[#c7d8cd] bg-[#e8f0e8] p-5"><div className="flex gap-3"><Shield size={18} className="shrink-0 text-secondary" /><div><h3 className="text-sm font-bold text-[#264e42]">Community-first play</h3><p className="mt-1 text-xs leading-5 text-[#496358]">Payments are reviewed by the tournament team. Your spot is confirmed once your proof is approved.</p></div></div></div>
      </aside>
    </div>
    </>}
    {registerOpen && event && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#15202c]/60 p-0 backdrop-blur-sm sm:items-center sm:p-5"><div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[24px] border border-border bg-background p-5 shadow-2xl sm:rounded-[24px] sm:p-7">
      <div className="mb-5 flex items-start justify-between"><div><p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-primary">Registration</p><h2 className="mt-1 font-display text-2xl font-bold">Bring your crew</h2><p className="mt-1 text-sm text-muted-foreground">{event.teamSize} player{event.teamSize > 1 ? 's' : ''} · {money(event.entryFeeNpr)} per team</p></div><button onClick={() => setRegisterOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-muted" aria-label="Close registration" data-testid="button-close-registration"><X size={18} /></button></div>
      <form onSubmit={submit} className="space-y-4"><Field label="Team name"><input className={inputClass} required maxLength={80} value={teamName} onChange={e => setTeamName(e.target.value)} placeholder="The name on the scoreboard" data-testid="input-team-name" /></Field>
        {members.map((member, i) => <div key={i} className="rounded-2xl border border-border bg-card p-4"><div className="mb-3 flex items-center justify-between"><b className="text-sm">Player {i + 1}{i === 0 ? ' · team lead' : ''}</b><span className="font-mono text-[10px] text-muted-foreground">ROSTER</span></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Free Fire name"><input required maxLength={60} className={inputClass} value={member.gameName} onChange={e => setMembers(prev => prev.map((p, j) => j === i ? { ...p, gameName: e.target.value } : p))} placeholder="In-game display name" data-testid={`input-player-name-${i}`} /></Field><Field label="Player UID"><input required maxLength={30} className={inputClass} value={member.uid} onChange={e => setMembers(prev => prev.map((p, j) => j === i ? { ...p, uid: e.target.value } : p))} placeholder="Your Free Fire UID" data-testid={`input-player-uid-${i}`} /></Field></div></div>)}
        {submitError && <p role="alert" className="rounded-xl bg-[#fff0ec] p-3 text-sm text-[#9e3a2a]">{submitError}</p>}
        <div className="flex gap-3 pt-2"><Button variant="secondary" className="flex-1" onClick={() => setRegisterOpen(false)}>Cancel</Button><Button type="submit" disabled={registration.isPending} className="flex-1" testId="button-submit-registration">{registration.isPending ? 'Saving entry…' : 'Create registration'}</Button></div>
      </form>
    </div></div>}
  </main></SiteFrame>;
}
function PaymentQr({ query, available }: { query: { data: Blob | undefined; isLoading: boolean; error: unknown }; available: boolean }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!query.data) { setSrc(''); return; }
    const url = URL.createObjectURL(query.data);
    setSrc(url); return () => URL.revokeObjectURL(url);
  }, [query.data]);
  if (!available) return <div className="rounded-[20px] border border-border bg-card p-5"><div className="flex items-center gap-3"><Coins className="text-primary" /><div><b className="text-sm">Payment details</b><p className="mt-0.5 text-xs text-muted-foreground">Shared after your registration.</p></div></div></div>;
  return <div className="rounded-[20px] border border-border bg-card p-5"><div className="flex items-center gap-2"><Coins size={17} className="text-primary" /><b className="text-sm">Official payment QR</b></div>
    {query.isLoading ? <div className="skeleton mt-4 aspect-square w-full rounded-xl" /> : query.error ? <p className="mt-3 text-xs text-muted-foreground">Payment QR could not be loaded.</p> : src ? <img src={src} alt="Tournament payment QR code" className="mx-auto mt-4 aspect-square max-h-64 rounded-xl border border-border bg-white object-contain p-3" data-testid="img-payment-qr" /> : <p className="mt-3 text-xs text-muted-foreground">QR instructions are available after entry.</p>}
  </div>;
}
function Leaderboard({ query }: { query: { data: LeaderboardEntry[] | undefined; isLoading: boolean; error: unknown; refetch: () => unknown } }) {
  const rows = query.data || [];
  return <section className="rounded-[22px] border border-border bg-card p-5 sm:p-7"><div className="flex items-end justify-between gap-3"><div><p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-primary">Live standings</p><h2 className="mt-1 font-display text-2xl font-bold">Leaderboard</h2></div><Trophy className="text-[#c99121]" /></div>
    <QueryState loading={query.isLoading} error={query.error} onRetry={() => query.refetch()} />
    {!query.isLoading && !query.error && (rows.length ? <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[550px] text-left text-sm"><thead><tr className="border-b border-border text-[10px] font-bold uppercase tracking-widest text-muted-foreground"><th className="pb-3 pr-3">Rank</th><th className="pb-3">Team</th><th className="pb-3 text-right">Kills</th><th className="pb-3 text-right">Placement</th><th className="pb-3 text-right">Total</th></tr></thead><tbody>{rows.map(row => <tr key={row.registrationId} data-testid={`leaderboard-row-${row.registrationId}`} className="border-b border-border/70 last:border-0"><td className="py-3 pr-3"><span className={cx('grid h-8 w-8 place-items-center rounded-lg font-mono text-xs font-bold', row.rank === 1 ? 'bg-[#f5e7b7] text-[#795c12]' : 'bg-muted')}>{String(row.rank).padStart(2, '0')}</span></td><td className="py-3"><b>{row.teamName}</b><p className="mt-0.5 text-[11px] text-muted-foreground">{row.members.map(m => m.gameName).join(' · ')}</p></td><td className="py-3 text-right font-mono">{row.totalKills}</td><td className="py-3 text-right font-mono">{row.totalPlacementPoints}</td><td className="py-3 text-right font-mono font-bold">{row.totalPoints}</td></tr>)}</tbody></table></div>
      : <div className="mt-5 rounded-xl bg-muted/60 px-4 py-7 text-center"><Trophy className="mx-auto text-muted-foreground" size={22} /><p className="mt-2 text-sm font-bold">No scores posted yet</p><p className="mt-1 text-xs text-muted-foreground">Standings will appear once results are entered.</p></div>)}
  </section>;
}
function MyEntriesPage() {
  const query = useListMyRegistrations();
  return <SiteFrame><main className="page-enter mx-auto max-w-7xl px-4 pb-12 pt-9 sm:px-7 sm:pt-12"><PageHeading eyebrow="Your match history" title="My entries" description="Follow each registration, payment review, and upcoming lobby." />
    <QueryState loading={query.isLoading} error={query.error} onRetry={() => query.refetch()} />
    {!query.isLoading && !query.error && (query.data?.length ? <div className="grid gap-5 lg:grid-cols-2">{query.data.map(entry => <EntryCard key={entry.id} entry={entry} />)}</div> : <div className="rounded-[22px] border border-dashed border-border bg-card/70 px-6 py-14 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e9e5d9] text-secondary"><Swords /></div><h2 className="mt-4 font-display text-xl font-bold">Your first lobby is out there</h2><p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">Once you register, your team and payment status will show up here.</p><Link href="/" className="button-link mt-5" data-testid="link-explore-tournaments">Explore tournaments <ArrowRight size={15} /></Link></div>)}
  </main></SiteFrame>;
}
function EntryCard({ entry }: { entry: MyRegistration }) {
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const uploadUrl = useRequestUploadUrl();
  const submitProof = useSubmitPaymentProof();
  const cache = useQueryClient();
  const busy = uploadUrl.isPending || submitProof.isPending;
  const sendFile = async () => {
    if (!file) return;
    setMessage(''); setError('');
    try {
      const response = await uploadUrl.mutateAsync({ data: { name: file.name, size: file.size, contentType: file.type as 'image/jpeg' | 'image/png' | 'image/webp' } });
      const uploaded = await fetch(response.uploadURL, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!uploaded.ok) throw new Error('The private upload did not complete. Choose the file and try again.');
      await submitProof.mutateAsync({ registrationId: entry.id, data: { objectPath: response.objectPath } });
      await cache.invalidateQueries({ queryKey: getListMyRegistrationsQueryKey() });
      setMessage('Payment proof uploaded securely. It is now waiting for review.');
      setFile(null);
    } catch (err) { setError(getError(err).message); }
  };
  return <article className="overflow-hidden rounded-[22px] border border-border bg-card" data-testid={`card-entry-${entry.id}`}>
    <div className="flex flex-wrap items-start justify-between gap-3 bg-[#202938] p-5 text-white sm:p-6"><div><div className="flex items-center gap-2"><span className="font-mono text-[10px] font-bold tracking-widest text-[#f5ca69]">{entry.tournamentId.toString().padStart(3, '0')} / {entry.teamName}</span><StatusPill status={entry.status} /></div><h2 className="mt-2 font-display text-xl font-bold">{entry.tournamentTitle}</h2><p className="mt-1 text-xs text-white/60">Starts {when(entry.startsAt, { dateStyle: 'medium', timeStyle: 'short' })}</p></div><div className="text-right"><p className="text-[10px] font-bold uppercase tracking-widest text-white/45">Entry fee</p><p className="mt-1 font-display text-lg font-bold">{money(entry.entryFeeNpr)}</p></div></div>
    <div className="p-5 sm:p-6"><div className="flex flex-wrap gap-2">{entry.members.map(m => <span key={m.uid} className="rounded-lg bg-muted px-3 py-2 text-xs font-semibold">{m.gameName} <span className="ml-1 font-mono text-[10px] text-muted-foreground">{m.uid}</span></span>)}</div>
      <div className="mt-5 flex items-start gap-3 rounded-xl border border-border bg-background p-3.5"><div className={cx('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg', entry.status === 'approved' ? 'bg-[#e1f0e8] text-[#27634f]' : 'bg-[#fff0c8] text-[#785b13]')}>{entry.status === 'approved' ? <BadgeCheck size={17} /> : <Clock3 size={17} />}</div><div><b className="text-sm">{entry.status === 'approved' ? 'Payment approved' : entry.status === 'rejected' ? 'Payment needs attention' : entry.status === 'pending_review' ? 'Proof received · in review' : 'Payment proof needed'}</b><p className="mt-1 text-xs leading-5 text-muted-foreground">{entry.reviewerNote || (entry.status === 'approved' ? 'Your roster is confirmed for this event.' : 'Upload a clear payment receipt to confirm your team spot.')}</p></div></div>
      <section className="mt-4 rounded-xl border border-border bg-background p-4" data-testid={`entry-lobby-details-${entry.id}`}>
        <div className="flex items-center justify-between gap-3"><div><h3 className="text-sm font-bold">Lobby details</h3><p className="mt-1 text-xs text-muted-foreground">{entry.status === 'approved' ? 'Map timing and room access for your team.' : 'Map start times are listed below. Room access unlocks after payment approval.'}</p></div>{entry.status === 'approved' && <BadgeCheck size={18} className="shrink-0 text-secondary" />}</div>
        {entry.maps.length ? <div className="mt-3 divide-y divide-border">{entry.maps.map(map => <div key={map.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_1fr]"><div><p className="text-xs font-bold">{map.position}. {map.name}</p><p className="mt-1 text-[11px] text-muted-foreground">{when(map.startsAt)}</p></div>{entry.status === 'approved' ? <div className="grid grid-cols-2 gap-2 text-[11px]"><div className="rounded-lg bg-muted/70 px-2.5 py-2"><span className="block text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Room code</span><b className="mt-1 block break-all font-mono">{map.roomCode || 'Not shared yet'}</b></div><div className="rounded-lg bg-muted/70 px-2.5 py-2"><span className="block text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Password</span><b className="mt-1 block break-all font-mono">{map.roomPassword || 'Not shared yet'}</b></div></div> : <div className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground"><Shield size={13} /> Room access locked</div>}</div>)}</div> : <p className="mt-3 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">The organizer has not posted the map schedule yet.</p>}
      </section>
      {entry.status !== 'approved' && entry.status !== 'pending_review' && <div className="mt-4"><label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-background px-4 text-sm font-bold transition hover:border-primary hover:bg-primary/5"><FileImage size={17} className="text-primary" />{file ? file.name : entry.paymentProofPath ? 'Choose a replacement receipt' : 'Choose payment receipt'}<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { const selected = e.target.files?.[0]; setFile(selected || null); setError(''); }} data-testid={`input-payment-proof-${entry.id}`} /></label><p className="mt-1.5 text-[10px] text-muted-foreground">JPEG, PNG or WebP · max 10 MB · uploaded privately</p>
        {file && <Button disabled={busy} onClick={sendFile} className="mt-3 w-full" testId={`button-upload-proof-${entry.id}`}><Upload size={15} />{busy ? 'Uploading securely…' : 'Upload payment proof'}</Button>}
        {message && <p role="status" className="mt-2 text-xs font-semibold text-secondary">{message}</p>}{error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}</div>}
    </div>
  </article>;
}
function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const client = useQueryClient();
  useEffect(() => {
    let previous: string | null | undefined;
    return addListener(({ user }) => {
      const next = user?.id ?? null;
      if (previous !== undefined && previous !== next) client.clear();
      previous = next;
    });
  }, [addListener, client]);
  return null;
}
function SignInPage() { return <AuthScreen><SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} /></AuthScreen>; }
function SignUpPage() { return <AuthScreen><SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} /></AuthScreen>; }
function AuthScreen({ children }: { children: ReactNode }) { return <div className="noise flex min-h-[100dvh] flex-col items-center justify-center bg-[#e9e5d9] px-4 py-8"><Wordmark className="mb-6" />{children}<p className="mt-5 max-w-sm text-center text-xs text-muted-foreground">Keshu tournaments are community-run events for Free Fire players in Nepal.</p></div>; }
function HomeRedirect() { return <HomePage />; }
function MyEntriesRoute() { const { isSignedIn, isLoaded } = useUser(); if (!isLoaded) return <div className="min-h-[100dvh] p-8"><div className="skeleton mx-auto h-40 max-w-4xl rounded-2xl" /></div>; return isSignedIn ? <MyEntriesPage /> : <Redirect to="/sign-in" />; }
function RoutedErrorBoundary({ children }: { children: ReactNode }) { const [location] = useLocation(); return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>; }
function AdminShell({ children, active }: { children: ReactNode; active: string }) {
  const { user } = useUser(); const { signOut } = useClerk();
  const nav = [['/admin', 'Overview', LayoutDashboard], ['/admin/tournaments', 'Tournaments', Gamepad2], ['/admin/registrations', 'Payment review', Coins]] as const;
  return <div className="min-h-[100dvh] bg-[#f1efe8] md:flex"><aside className="hidden w-[248px] shrink-0 flex-col bg-[#202938] px-5 py-6 text-[#fff9ed] md:flex"><Wordmark /><p className="mb-3 mt-10 px-3 font-mono text-[9px] font-bold uppercase tracking-[.2em] text-white/40">Operations desk</p><nav className="space-y-1">{nav.map(([href, label, Icon]) => <Link key={href} href={href} className={cx('flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition', active === href ? 'bg-white/10 text-[#f5ca69]' : 'text-white/65 hover:bg-white/5 hover:text-white')}><Icon size={17} />{label}</Link>)}</nav><div className="mt-auto rounded-xl border border-white/10 bg-white/5 p-3"><p className="truncate text-xs font-bold">{user?.fullName || user?.primaryEmailAddress?.emailAddress || 'Organizer'}</p><p className="mt-1 font-mono text-[9px] uppercase tracking-widest text-white/45">Signed in</p><button onClick={() => signOut({ redirectUrl: basePath || '/' })} className="mt-3 flex items-center gap-2 text-xs text-white/65 hover:text-white" data-testid="button-admin-signout"><LogOut size={13} /> Sign out</button></div></aside>
    <div className="min-w-0 flex-1"><header className="flex min-h-[70px] items-center justify-between border-b border-border bg-background px-4 sm:px-7"><div className="flex items-center gap-2 md:hidden"><Wordmark compact href="/admin" /><b className="text-sm">Ops desk</b></div><div className="hidden items-center gap-2 text-xs font-semibold text-muted-foreground md:flex"><Activity size={15} className="text-secondary" /> Tournament operations</div><div className="flex items-center gap-3"><span className="hidden text-xs font-semibold text-muted-foreground sm:inline">{user?.primaryEmailAddress?.emailAddress}</span><Link href="/" className="rounded-lg px-3 py-2 text-xs font-bold text-muted-foreground hover:bg-muted">View public site</Link></div></header>
      <div className="border-b border-border bg-background px-3 py-2 md:hidden"><nav className="flex gap-2 overflow-x-auto">{nav.map(([href, label]) => <Link key={href} href={href} className={cx('whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold', active === href ? 'bg-[#202938] text-white' : 'bg-muted text-muted-foreground')}>{label}</Link>)}</nav></div>
      <main className="mx-auto max-w-7xl p-4 sm:p-7 lg:p-9">{children}</main></div></div>;
}
function AccessState({ error, retry }: { error: unknown; retry?: () => void }) {
  const status = getError(error).status;
  if (status === 401) return <div className="rounded-2xl border border-border bg-card p-8 text-center"><ShieldAlert className="mx-auto text-primary" size={30} /><h2 className="mt-3 font-display text-xl font-bold">Sign in to the operations desk</h2><p className="mt-2 text-sm text-muted-foreground">This area is for event organizers. Sign in with an authorized account to continue.</p><Link href="/sign-in" className="button-link mt-5">Sign in <ArrowRight size={15} /></Link></div>;
  if (status === 403) return <div className="rounded-2xl border border-[#e2b7ad] bg-[#fff4f0] p-8 text-center"><ShieldAlert className="mx-auto text-[#aa4934]" size={30} /><h2 className="mt-3 font-display text-xl font-bold text-[#753425]">Access denied</h2><p className="mx-auto mt-2 max-w-md text-sm text-[#895447]">This account is signed in, but it does not have organizer permissions. Tournament controls are protected by server authorization.</p><Link href="/" className="mt-5 inline-flex text-sm font-bold text-[#a74430]">Return to public events</Link></div>;
  return <div className="rounded-2xl border border-border bg-card p-6"><p className="text-sm font-semibold">Operations data could not be loaded.</p><p className="mt-1 text-xs text-muted-foreground">{getError(error).message}</p>{retry && <Button variant="secondary" onClick={retry} className="mt-4"><RefreshCw size={14} /> Retry</Button>}</div>;
}
function AdminOverviewPage() {
  const query = useGetAdminOverview();
  return <AdminShell active="/admin"><PageHeading eyebrow="Organizer dashboard" title="Operations overview" description="A live read on your events, registrations, and payment queue." />
    {query.error ? <AccessState error={query.error} retry={() => query.refetch()} /> : query.isLoading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map(i => <div className="skeleton h-32 rounded-2xl" key={i} />)}</div> : query.data && <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[[Gamepad2, 'Total tournaments', query.data.totalTournaments, 'all events'], [Activity, 'Open lobbies', query.data.openTournaments, 'accepting players'], [Coins, 'Payment reviews', query.data.pendingPayments, 'waiting on your call'], [BadgeCheck, 'Approved teams', query.data.approvedTeams, 'ready to play']].map(([Icon, label, value, foot], i) => {
        const Glyph = Icon as typeof Gamepad2; return <div key={i} className="rounded-[20px] border border-border bg-card p-5"><div className="flex items-center justify-between"><span className="text-xs font-bold text-muted-foreground">{label as string}</span><Glyph size={17} className={i === 2 ? 'text-primary' : 'text-secondary'} /></div><p className="mt-4 font-display text-4xl font-bold">{value as number}</p><p className="mt-1 text-[11px] text-muted-foreground">{foot as string}</p></div>;
      })}</div>
      <section className="mt-8 rounded-[22px] border border-border bg-card p-5 sm:p-7"><div className="flex items-end justify-between"><div><p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-primary">Latest activity</p><h2 className="mt-1 font-display text-2xl font-bold">Recent registrations</h2></div><Link href="/admin/registrations" className="text-xs font-bold text-secondary">Review payments <ArrowRight size={13} className="inline" /></Link></div>
        {query.data.recentRegistrations.length ? <div className="mt-5 divide-y divide-border">{query.data.recentRegistrations.map(row => <AdminRegistrationRow key={row.id} row={row} compact />)}</div> : <p className="mt-5 rounded-xl bg-muted/50 p-6 text-center text-sm text-muted-foreground">New registrations will show here.</p>}</section>
    </>}
  </AdminShell>;
}
function AdminRegistrationRow({ row, compact = false }: { row: AdminRegistration; compact?: boolean }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 py-4" data-testid={`recent-registration-${row.id}`}>
    <div className="min-w-[180px] flex-1"><div className="flex flex-wrap items-center gap-2"><b className="text-sm">{row.teamName}</b><StatusPill status={row.status} /></div><p className="mt-1 text-xs text-muted-foreground">{row.tournamentTitle} · {row.userEmail}</p>{!compact && <p className="mt-1 text-[11px] text-muted-foreground">{row.members.map(m => m.gameName).join(' · ')}</p>}</div>
    <div className="flex items-center gap-4"><span className="font-mono text-xs font-bold">{money(row.entryFeeNpr)}</span><Link href="/admin/registrations" className="rounded-lg border border-border px-3 py-2 text-xs font-bold hover:bg-muted" data-testid={`link-review-registration-${row.id}`}>Review</Link></div>
  </div>;
}
function AdminTournamentsPage() {
  const query = useListAdminTournaments();
  const create = useCreateTournament();
  const uploadQr = useRequestUploadUrl();
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const [qrError, setQrError] = useState('');
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [form, setForm] = useState({ title: '', description: '', mode: 'BR', teamSize: '4', entryFeeNpr: '150', maxTeams: '12', startsAt: '', registrationDeadline: '', maps: 'Bermuda, Purgatory, Alpine' });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setQrError('');
    if (qrFile && (!['image/jpeg', 'image/png', 'image/webp'].includes(qrFile.type) || qrFile.size > 10 * 1024 * 1024)) {
      setQrError(qrFile.size > 10 * 1024 * 1024 ? 'QR image must be 10 MB or smaller.' : 'Choose a JPEG, PNG, or WebP image.');
      return;
    }
    let paymentQrPath: string | null = null;
    if (qrFile) {
      try {
        const signed = await uploadQr.mutateAsync({ data: { name: qrFile.name, size: qrFile.size, contentType: qrFile.type as 'image/jpeg' | 'image/png' | 'image/webp', purpose: 'payment_qr' } });
        const put = await fetch(signed.uploadURL, { method: 'PUT', headers: { 'Content-Type': qrFile.type }, body: qrFile });
        if (!put.ok) throw new Error('The QR image could not be uploaded. Please choose it again and retry.');
        paymentQrPath = signed.objectPath;
      } catch (error) {
        setQrError(getError(error).message);
        return;
      }
    }
    const data: TournamentInput = {
      title: form.title.trim(), description: form.description.trim(), mode: form.mode as 'BR' | 'CS',
      teamSize: Number(form.teamSize) as 1 | 2 | 4, entryFeeNpr: Number(form.entryFeeNpr), maxTeams: Number(form.maxTeams),
      startsAt: new Date(form.startsAt).toISOString(), registrationDeadline: form.registrationDeadline ? new Date(form.registrationDeadline).toISOString() : null,
      status: 'open', mapNames: form.maps.split(',').map(v => v.trim()).filter(Boolean), killPointValue: 1,
      placementPoints: [12, 9, 8, 7, 6, 5, 4, 3, 2, 1], paymentQrPath,
    };
    try {
      await create.mutateAsync({ data });
      cache.invalidateQueries({ queryKey: getListAdminTournamentsQueryKey() }); cache.invalidateQueries({ queryKey: getListTournamentsQueryKey() }); cache.invalidateQueries({ queryKey: getGetAdminOverviewQueryKey() });
      setOpen(false); setQrFile(null); setErr(''); setQrError('');
    } catch (error) { setErr(getError(error).message); }
  };
  return <AdminShell active="/admin/tournaments"><PageHeading eyebrow="Event control" title="Tournaments" description="Create events, update their running state, and configure the details players see." action={<Button onClick={() => setOpen(true)} testId="button-create-tournament"><Plus size={16} /> New tournament</Button>} />
    {query.error ? <AccessState error={query.error} retry={() => query.refetch()} /> : query.isLoading ? <div className="skeleton h-56 rounded-2xl" /> : query.data?.length ? <div className="overflow-hidden rounded-[20px] border border-border bg-card"><div className="hidden grid-cols-[1.5fr_.7fr_.8fr_.7fr_auto] gap-3 border-b border-border bg-muted/60 px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground md:grid"><span>Event</span><span>Mode</span><span>Start</span><span>Teams</span><span>State</span></div>{query.data.map(t => <AdminTournamentRow key={t.id} tournament={t} />)}</div> : <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center"><Gamepad2 className="mx-auto text-secondary" /><h2 className="mt-3 font-display text-xl font-bold">No tournaments yet</h2><p className="mt-1 text-sm text-muted-foreground">Create your first event and open the lobby.</p><Button onClick={() => setOpen(true)} className="mt-4"><Plus size={15} /> Create tournament</Button></div>}
    {open && <Modal title="Create a tournament" close={() => setOpen(false)}><form className="space-y-4" onSubmit={submit}><Field label="Event title"><input required maxLength={120} className={inputClass} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Friday Night Bermuda" data-testid="input-event-title" /></Field><Field label="Description"><textarea maxLength={2000} className={`${inputClass} min-h-20`} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="A few words for your players" data-testid="input-event-description" /></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Mode"><select className={inputClass} value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value })} data-testid="select-event-mode"><option value="BR">Battle Royale</option><option value="CS">Clash Squad</option></select></Field><Field label="Squad size"><select className={inputClass} value={form.teamSize} onChange={e => setForm({ ...form, teamSize: e.target.value })} data-testid="select-team-size"><option value="1">Solo</option><option value="2">Duo</option><option value="4">Squad · 4</option></select></Field><Field label="Entry fee (NPR)"><input type="number" min="0" required className={inputClass} value={form.entryFeeNpr} onChange={e => setForm({ ...form, entryFeeNpr: e.target.value })} data-testid="input-entry-fee" /></Field><Field label="Team capacity"><input type="number" min="1" required className={inputClass} value={form.maxTeams} onChange={e => setForm({ ...form, maxTeams: e.target.value })} data-testid="input-capacity" /></Field><Field label="Start time"><input type="datetime-local" required className={inputClass} value={form.startsAt} onChange={e => setForm({ ...form, startsAt: e.target.value })} data-testid="input-start-time" /></Field><Field label="Registration deadline"><input type="datetime-local" className={inputClass} value={form.registrationDeadline} onChange={e => setForm({ ...form, registrationDeadline: e.target.value })} data-testid="input-registration-deadline" /></Field></div><Field label="Maps" hint="Separate map names with commas."><input className={inputClass} value={form.maps} onChange={e => setForm({ ...form, maps: e.target.value })} data-testid="input-map-names" /></Field>
      <Field label="eSewa payment QR" hint="Optional · JPEG, PNG or WebP · max 10 MB. Uploaded privately."><input type="file" accept="image/jpeg,image/png,image/webp" className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-xs file:font-bold`} onChange={e => { const selected = e.target.files?.[0] || null; setQrError(''); if (selected && selected.size > 10 * 1024 * 1024) { setQrFile(null); setQrError('QR image must be 10 MB or smaller.'); e.target.value = ''; return; } if (selected && !['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) { setQrFile(null); setQrError('Choose a JPEG, PNG, or WebP image.'); e.target.value = ''; return; } setQrFile(selected); }} data-testid="input-payment-qr" /></Field>
      {qrFile && <p className="text-xs font-semibold text-secondary" data-testid="text-qr-selected">Selected: {qrFile.name}</p>}
      {qrError && <p role="alert" className="rounded-xl bg-[#fff0ec] p-3 text-sm text-[#9e3a2a]" data-testid="error-payment-qr">{qrError}</p>}
      {err && <p role="alert" className="rounded-xl bg-[#fff0ec] p-3 text-sm text-[#9e3a2a]" data-testid="error-create-tournament">{err}</p>}<div className="flex gap-3 pt-2"><Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" className="flex-1" disabled={create.isPending || uploadQr.isPending}>{uploadQr.isPending ? 'Uploading QR…' : create.isPending ? 'Creating…' : 'Create event'}</Button></div></form></Modal>}
  </AdminShell>;
}
function AdminTournamentRow({ tournament }: { tournament: AdminTournament }) {
  const update = useUpdateTournament(); const cache = useQueryClient();
  const toggle = () => update.mutate({ tournamentId: tournament.id, data: { status: tournament.status === 'open' ? 'live' : tournament.status === 'live' ? 'completed' : 'open' } }, {
    onSuccess: () => { cache.invalidateQueries({ queryKey: getListAdminTournamentsQueryKey() }); cache.invalidateQueries({ queryKey: getListTournamentsQueryKey() }); cache.invalidateQueries({ queryKey: getGetAdminOverviewQueryKey() }); },
  });
  return <div className="grid gap-3 border-b border-border p-4 last:border-0 md:grid-cols-[1.5fr_.7fr_.8fr_.7fr_auto] md:items-center md:px-5"><div><Link href={`/admin/tournaments/${tournament.id}`} className="font-bold hover:text-primary">{tournament.title}</Link><p className="mt-1 text-xs text-muted-foreground">{tournament.mapNames.join(' · ')}</p></div><span className="text-xs font-semibold text-muted-foreground">{tournament.mode} · {tournament.teamSize}-player</span><span className="text-xs text-muted-foreground">{when(tournament.startsAt, { dateStyle: 'medium' })}</span><span className="text-xs font-mono">{tournament.registeredTeams}/{tournament.maxTeams}</span><div className="flex items-center justify-between gap-2"><StatusPill status={tournament.status} /><Link href={`/admin/tournaments/${tournament.id}`} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Manage tournament" data-testid={`link-manage-tournament-${tournament.id}`}><ArrowRight size={16} /></Link></div></div>;
}
function AdminTournamentDetailPage() {
  const { tournamentId } = useParams<{ tournamentId: string }>(); const id = Number(tournamentId);
  const query = useListAdminTournaments();
  const tournament = query.data?.find(t => t.id === id);
  const update = useUpdateTournament(); const addMap = useCreateTournamentMap();
  const updateMap = useUpdateTournamentMap();
  const checkins = useListTournamentCheckIns(id, { query: { queryKey: getListTournamentCheckInsQueryKey(id), enabled: Number.isFinite(id) } });
  const verify = useVerifyPlayerCheckIn(); const saveResults = useSaveMapResults();
  const leaderboard = useGetTournamentLeaderboard(id, { query: { queryKey: getGetTournamentLeaderboardQueryKey(id), enabled: Number.isFinite(id) } });
  const cache = useQueryClient();
  const [draft, setDraft] = useState<Partial<AdminTournament>>({});
  const [mapName, setMapName] = useState('');
  const [mapDrafts, setMapDrafts] = useState<Record<number, { roomCode: string; roomPassword: string; startsAt: string }>>({});
  const [mapSaveError, setMapSaveError] = useState<Record<number, string>>({});
  const [uid, setUid] = useState(''); const [checkMessage, setCheckMessage] = useState(''); const [checkError, setCheckError] = useState('');
  const [mapId, setMapId] = useState(''); const [results, setResults] = useState<Record<number, { placement: string; kills: string }>>({});
  const [resultMessage, setResultMessage] = useState('');
  useEffect(() => { if (tournament) setDraft({ title: tournament.title, description: tournament.description, status: tournament.status, entryFeeNpr: tournament.entryFeeNpr, maxTeams: tournament.maxTeams, killPointValue: tournament.killPointValue, placementPoints: tournament.placementPoints, startsAt: tournament.startsAt, registrationDeadline: tournament.registrationDeadline }); }, [tournament]);
  const invalidateEvent = () => {
    cache.invalidateQueries({ queryKey: getListAdminTournamentsQueryKey() }); cache.invalidateQueries({ queryKey: getGetTournamentQueryKey(id) }); cache.invalidateQueries({ queryKey: getListTournamentsQueryKey() }); cache.invalidateQueries({ queryKey: getGetAdminOverviewQueryKey() });
  };
  const onSettings = (e: FormEvent) => { e.preventDefault(); if (!tournament) return; update.mutate({ tournamentId: id, data: { ...draft, entryFeeNpr: Number(draft.entryFeeNpr), maxTeams: Number(draft.maxTeams), killPointValue: Number(draft.killPointValue) } }, { onSuccess: invalidateEvent }); };
  const onMap = (e: FormEvent) => { e.preventDefault(); if (!mapName.trim()) return; addMap.mutate({ tournamentId: id, data: { name: mapName.trim() } }, { onSuccess: () => { setMapName(''); invalidateEvent(); } }); };
  const saveMapAccess = (mapId: number, values: { roomCode: string; roomPassword: string; startsAt: string }) => {
    setMapSaveError(current => ({ ...current, [mapId]: '' }));
    updateMap.mutate({
      tournamentId: id,
      mapId,
      data: {
        roomCode: values.roomCode.trim() || null,
        roomPassword: values.roomPassword.trim() || null,
        startsAt: values.startsAt ? new Date(values.startsAt).toISOString() : null,
      },
    }, {
      onSuccess: invalidateEvent,
      onError: error => setMapSaveError(current => ({ ...current, [mapId]: getError(error).message })),
    });
  };
  const onCheckin = (e: FormEvent) => { e.preventDefault(); setCheckMessage(''); setCheckError(''); verify.mutate({ tournamentId: id, data: { uid: uid.trim() } }, { onSuccess: r => { setCheckMessage(`${r.gameName} · ${r.teamName} checked in.`); setUid(''); cache.invalidateQueries({ queryKey: getListTournamentCheckInsQueryKey(id) }); }, onError: e => setCheckError(getError(e).message) }); };
  const onResults = (e: FormEvent) => {
    e.preventDefault(); if (!mapId) return;
    const payload: MapResult[] = Object.entries(results).filter(([, v]) => v.placement || v.kills).map(([registrationId, v]) => ({ registrationId: Number(registrationId), placement: Number(v.placement || 1), kills: Number(v.kills || 0) }));
    saveResults.mutate({ tournamentId: id, mapId: Number(mapId), data: { results: payload } }, { onSuccess: () => { setResultMessage(`${payload.length} team scores saved.`); cache.invalidateQueries({ queryKey: getGetTournamentLeaderboardQueryKey(id) }); invalidateEvent(); } });
  };
  return <AdminShell active="/admin/tournaments"><Link href="/admin/tournaments" className="mb-6 inline-flex items-center gap-2 text-xs font-bold text-muted-foreground"><ArrowLeft size={14} /> All tournaments</Link>
    {query.error ? <AccessState error={query.error} retry={() => query.refetch()} /> : query.isLoading ? <div className="skeleton h-40 rounded-2xl" /> : !tournament ? <div className="rounded-2xl border border-border bg-card p-8"><h2 className="font-display text-xl font-bold">Event not found</h2><p className="mt-2 text-sm text-muted-foreground">This event may have been removed.</p></div> : <>
      <PageHeading eyebrow="Event management" title={tournament.title} description={`${tournament.mode} · ${tournament.teamSize}-player teams · ${tournament.registeredTeams} registered`} action={<StatusPill status={tournament.status} />} />
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-[20px] border border-border bg-card p-5"><div className="flex items-center gap-2"><LayoutDashboard size={17} className="text-primary" /><h2 className="font-display text-xl font-bold">Event settings</h2></div>
          <form onSubmit={onSettings} className="mt-5 space-y-3"><Field label="Title"><input className={inputClass} value={draft.title || ''} onChange={e => setDraft({ ...draft, title: e.target.value })} /></Field><Field label="Description"><textarea className={`${inputClass} min-h-20`} value={draft.description || ''} onChange={e => setDraft({ ...draft, description: e.target.value })} /></Field><div className="grid grid-cols-2 gap-3"><Field label="Status"><select className={inputClass} value={draft.status || tournament.status} onChange={e => setDraft({ ...draft, status: e.target.value as AdminTournament['status'] })}>{['draft','open','full','live','completed','cancelled'].map(s => <option value={s} key={s}>{s}</option>)}</select></Field><Field label="Entry fee"><input type="number" min="0" className={inputClass} value={draft.entryFeeNpr ?? ''} onChange={e => setDraft({ ...draft, entryFeeNpr: Number(e.target.value) })} /></Field><Field label="Capacity"><input type="number" min="1" className={inputClass} value={draft.maxTeams ?? ''} onChange={e => setDraft({ ...draft, maxTeams: Number(e.target.value) })} /></Field><Field label="Points per kill"><input type="number" min="0" className={inputClass} value={draft.killPointValue ?? ''} onChange={e => setDraft({ ...draft, killPointValue: Number(e.target.value) })} /></Field></div><Field label="Placement scoring" hint="Comma-separated points for each finishing place."><input className={inputClass} value={draft.placementPoints?.join(', ') || ''} onChange={e => setDraft({ ...draft, placementPoints: e.target.value.split(',').map(Number).filter(n => Number.isFinite(n)) })} /></Field><Button type="submit" disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save event settings'}</Button></form>
        </section>
        <section className="rounded-[20px] border border-border bg-card p-5"><div className="flex items-center gap-2"><Map size={17} className="text-secondary" /><h2 className="font-display text-xl font-bold">Map sequence & room access</h2></div><p className="mt-1 text-xs text-muted-foreground">Room credentials are private organizer settings and are only returned to approved teams.</p>
          <div className="mt-4 space-y-3">{tournament.maps?.map((m, i) => {
            const values = mapDrafts[m.id] || { roomCode: m.roomCode || '', roomPassword: m.roomPassword || '', startsAt: dateTimeLocal(m.startsAt) };
            return <div key={m.id} className="rounded-xl border border-border bg-muted/35 p-3.5" data-testid={`map-access-${m.id}`}>
              <div className="mb-3 flex items-center gap-3"><span className="font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, '0')}</span><b className="flex-1 text-sm">{m.name}</b><StatusPill status={m.status} /></div>
              <div className="grid gap-3 sm:grid-cols-2"><Field label="Start time"><input type="datetime-local" className={inputClass} value={values.startsAt} onChange={e => setMapDrafts(current => ({ ...current, [m.id]: { ...values, startsAt: e.target.value } }))} data-testid={`input-map-start-${m.id}`} /></Field><Field label="Room code"><input className={inputClass} value={values.roomCode} onChange={e => setMapDrafts(current => ({ ...current, [m.id]: { ...values, roomCode: e.target.value } }))} placeholder="Enter room code" data-testid={`input-room-code-${m.id}`} /></Field><Field label="Room password"><input type="password" className={inputClass} value={values.roomPassword} onChange={e => setMapDrafts(current => ({ ...current, [m.id]: { ...values, roomPassword: e.target.value } }))} placeholder="Enter room password" data-testid={`input-room-password-${m.id}`} /></Field></div>
              {mapSaveError[m.id] && <p role="alert" className="mt-2 text-xs text-destructive">{mapSaveError[m.id]}</p>}
              <Button className="mt-3" variant="secondary" disabled={updateMap.isPending} onClick={() => saveMapAccess(m.id, values)} testId={`button-save-map-access-${m.id}`}>{updateMap.isPending ? 'Saving map…' : 'Save map details'}</Button>
            </div>;
          })}</div><form onSubmit={onMap} className="mt-4 flex gap-2"><input className={inputClass} value={mapName} onChange={e => setMapName(e.target.value)} placeholder="Add a map" data-testid="input-add-map" /><Button type="submit" disabled={addMap.isPending} testId="button-add-map"><Plus size={15} /> Add</Button></form></section>
        <section className="rounded-[20px] border border-border bg-card p-5"><div className="flex items-center gap-2"><CheckCircle2 size={17} className="text-secondary" /><h2 className="font-display text-xl font-bold">UID check-in</h2></div><p className="mt-1 text-xs text-muted-foreground">Verify a player's UID against the approved roster before the match starts.</p><form onSubmit={onCheckin} className="mt-4 flex gap-2"><input required className={inputClass} value={uid} onChange={e => setUid(e.target.value)} placeholder="Enter Free Fire UID" data-testid="input-checkin-uid" /><Button type="submit" disabled={verify.isPending}>{verify.isPending ? 'Checking…' : 'Verify UID'}</Button></form>{checkMessage && <p role="status" className="mt-3 text-sm font-semibold text-secondary">{checkMessage}</p>}{checkError && <p role="alert" className="mt-3 text-sm text-destructive">{checkError}</p>}
          <QueryState loading={checkins.isLoading} error={checkins.error} onRetry={() => checkins.refetch()} />
          {!checkins.isLoading && !checkins.error && <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">{(checkins.data || []).map(row => <div key={row.registrationId} className="rounded-xl border border-border p-3"><div className="flex justify-between gap-2"><b className="text-sm">{row.teamName}</b><span className="font-mono text-[10px] text-muted-foreground">{row.checkedInCount}/{row.members.length} checked in</span></div><div className="mt-2 flex flex-wrap gap-2">{row.members.map(m => <span className={cx('rounded-md px-2 py-1 text-[10px]', m.checkedIn ? 'bg-[#e1f0e8] text-[#27634f]' : 'bg-muted text-muted-foreground')} key={m.uid}>{m.gameName} · {m.uid}{m.checkedIn ? ' · in' : ''}</span>)}</div></div>)}</div>}
        </section>
        <section className="rounded-[20px] border border-border bg-card p-5"><div className="flex items-center gap-2"><Trophy size={17} className="text-[#be8c20]" /><h2 className="font-display text-xl font-bold">Map results</h2></div><p className="mt-1 text-xs text-muted-foreground">Enter placement and kill totals for each registered team.</p><Field label="Select map"><select className={`${inputClass} mt-3`} value={mapId} onChange={e => setMapId(e.target.value)} data-testid="select-results-map"><option value="">Choose a map…</option>{tournament.maps?.map(m => <option key={m.id} value={m.id}>{m.position}. {m.name}</option>)}</select></Field>
          {mapId && <form onSubmit={onResults} className="mt-3"><div className="mb-2 grid grid-cols-[1fr_78px_78px] gap-2 text-[9px] font-bold uppercase tracking-widest text-muted-foreground"><span>Team</span><span>Place</span><span>Kills</span></div>{(checkins.data || []).filter(r => r.status === 'approved').map(row => <div key={row.registrationId} className="mb-2 grid grid-cols-[1fr_78px_78px] items-center gap-2"><span className="truncate text-xs font-semibold">{row.teamName}</span><input type="number" min="1" className={`${inputClass} px-2`} placeholder="—" value={results[row.registrationId]?.placement || ''} onChange={e => setResults({ ...results, [row.registrationId]: { placement: e.target.value, kills: results[row.registrationId]?.kills || '' } })} data-testid={`input-place-${row.registrationId}`} /><input type="number" min="0" className={`${inputClass} px-2`} placeholder="0" value={results[row.registrationId]?.kills || ''} onChange={e => setResults({ ...results, [row.registrationId]: { placement: results[row.registrationId]?.placement || '', kills: e.target.value } })} data-testid={`input-kills-${row.registrationId}`} /></div>)}<Button type="submit" disabled={saveResults.isPending || !checkins.data?.some(r => r.status === 'approved')} className="mt-3">{saveResults.isPending ? 'Saving scores…' : 'Save map results'}</Button></form>}
          {resultMessage && <p className="mt-3 text-xs font-semibold text-secondary">{resultMessage}</p>}{saveResults.error && <p role="alert" className="mt-3 text-xs text-destructive">{getError(saveResults.error).message}</p>}
          <div className="mt-5 border-t border-border pt-4"><p className="mb-2 text-xs font-bold">Current overall standings</p>{(leaderboard.data || []).slice(0, 6).map(row => <div key={row.registrationId} className="flex justify-between py-1.5 text-xs"><span><b className="mr-2 font-mono text-primary">#{row.rank}</b>{row.teamName}</span><b className="font-mono">{row.totalPoints} pts</b></div>)}</div>
        </section>
      </div>
    </>}
  </AdminShell>;
}
function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#15202c]/60 p-0 backdrop-blur-sm sm:items-center sm:p-5"><div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-[24px] border border-border bg-background p-5 shadow-2xl sm:rounded-[24px] sm:p-7"><div className="mb-5 flex items-center justify-between"><h2 className="font-display text-2xl font-bold">{title}</h2><button onClick={close} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-muted" aria-label="Close" data-testid="button-close-modal"><X size={18} /></button></div>{children}</div></div>;
}
function AdminPaymentsPage() {
  const [status, setStatus] = useState<'pending_review' | 'awaiting_payment' | 'approved' | 'rejected'>('pending_review');
  const query = useListAdminRegistrations({ status });
  const review = useReviewRegistration(); const cache = useQueryClient();
  const [notes, setNotes] = useState<Record<number, string>>({});
  const decide = (row: AdminRegistration, decision: 'approved' | 'rejected') => review.mutate({ registrationId: row.id, data: { status: decision, note: notes[row.id] || undefined } }, {
    onSuccess: () => { cache.invalidateQueries({ queryKey: getListAdminRegistrationsQueryKey({ status }) }); cache.invalidateQueries({ queryKey: getListAdminRegistrationsQueryKey() }); cache.invalidateQueries({ queryKey: getGetAdminOverviewQueryKey() }); cache.invalidateQueries({ queryKey: getListAdminTournamentsQueryKey() }); cache.invalidateQueries({ queryKey: getListTournamentsQueryKey() }); },
  });
  return <AdminShell active="/admin/registrations"><PageHeading eyebrow="Money desk" title="Payment review" description="Check the receipt against the registration, then confirm or return it with a note." />
    <div className="mb-5 flex flex-wrap gap-2">{(['pending_review', 'awaiting_payment', 'approved', 'rejected'] as const).map(s => <button key={s} onClick={() => setStatus(s)} className={cx('rounded-full border px-3.5 py-2 text-xs font-bold transition', status === s ? 'border-[#202938] bg-[#202938] text-white' : 'border-border bg-card text-muted-foreground hover:text-foreground')} data-testid={`filter-payment-${s}`}>{s.replaceAll('_', ' ')}</button>)}</div>
    {query.error ? <AccessState error={query.error} retry={() => query.refetch()} /> : query.isLoading ? <div className="skeleton h-60 rounded-2xl" /> : query.data?.length ? <div className="space-y-4">{query.data.map(row => <PaymentReviewCard key={row.id} row={row} note={notes[row.id] || ''} setNote={value => setNotes({ ...notes, [row.id]: value })} onApprove={() => decide(row, 'approved')} onReject={() => decide(row, 'rejected')} pending={review.isPending} error={review.error ? getError(review.error).message : ''} />)}</div> : <div className="rounded-[22px] border border-dashed border-border bg-card p-12 text-center"><CheckCircle2 className="mx-auto text-secondary" size={28} /><h2 className="mt-3 font-display text-xl font-bold">Nothing waiting in this queue</h2><p className="mt-1 text-sm text-muted-foreground">No registrations match “{status.replaceAll('_', ' ')}”.</p></div>}
  </AdminShell>;
}
function PaymentReviewCard({ row, note, setNote, onApprove, onReject, pending, error }: { row: AdminRegistration; note: string; setNote: (v: string) => void; onApprove: () => void; onReject: () => void; pending: boolean; error: string }) {
  const proof = useGetPaymentProof<Blob>(row.id, { query: { queryKey: getGetPaymentProofQueryKey(row.id), enabled: !!row.paymentProofPath } });
  const [src, setSrc] = useState('');
  useEffect(() => { if (!proof.data) { setSrc(''); return; } const url = URL.createObjectURL(proof.data); setSrc(url); return () => URL.revokeObjectURL(url); }, [proof.data]);
  return <article className="grid gap-5 rounded-[20px] border border-border bg-card p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,.8fr)]" data-testid={`review-registration-${row.id}`}>
    <div><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">Registration #{row.id}</p><h2 className="mt-1 font-display text-xl font-bold">{row.teamName}</h2><p className="mt-1 text-xs text-muted-foreground">{row.tournamentTitle} · {money(row.entryFeeNpr)}</p></div><StatusPill status={row.status} /></div>
      <p className="mt-3 text-xs text-muted-foreground">{row.userEmail} · Submitted {when(row.createdAt)}</p><div className="mt-4 flex flex-wrap gap-2">{row.members.map(m => <span key={m.uid} className="rounded-lg bg-muted px-2.5 py-2 text-xs font-semibold">{m.gameName} <span className="font-mono text-[10px] text-muted-foreground">UID {m.uid}</span></span>)}</div>
      <Field label="Reviewer note" hint="Shown to the player if their proof is returned."><textarea maxLength={500} className={`${inputClass} mt-2 min-h-20`} value={note} onChange={e => setNote(e.target.value)} placeholder="Optional note for the player" data-testid={`input-review-note-${row.id}`} /></Field>
      <div className="mt-4 flex flex-wrap gap-2"><Button variant="secondary" disabled={pending || row.status === 'approved'} onClick={onReject} testId={`button-reject-${row.id}`}>Return proof</Button><Button disabled={pending || row.status === 'approved'} onClick={onApprove} testId={`button-approve-${row.id}`}><Check size={15} /> Approve payment</Button></div>
      {error && <p role="alert" className="mt-3 text-xs text-destructive">{error}</p>}
    </div>
    <div className="min-h-48 rounded-2xl border border-border bg-muted/50 p-3">{row.paymentProofPath ? proof.isLoading ? <div className="skeleton h-52 rounded-xl" /> : proof.error ? <div className="flex h-52 items-center justify-center text-center text-xs text-muted-foreground">Private receipt unavailable.<br />Access may have expired.</div> : src ? <a href={src} target="_blank" rel="noreferrer" className="block" aria-label="Open private payment receipt"><img src={src} alt={`Payment proof submitted by ${row.teamName}`} className="mx-auto max-h-64 rounded-lg object-contain" data-testid={`img-proof-${row.id}`} /></a> : null : <div className="flex h-52 flex-col items-center justify-center text-center"><FileImage className="text-muted-foreground" size={25} /><p className="mt-2 text-sm font-bold">No receipt attached</p><p className="mt-1 text-xs text-muted-foreground">The player has not submitted proof.</p></div>}</div>
  </article>;
}
function AdminAuthGate({ children }: { children: ReactNode }) {
  const { isSignedIn, isLoaded } = useUser();
  if (!isLoaded) return <div className="min-h-[100dvh] bg-[#f1efe8] p-8"><div className="skeleton mx-auto h-48 max-w-6xl rounded-2xl" /></div>;
  return isSignedIn ? <>{children}</> : <Redirect to="/sign-in" />;
}
function AdminOverviewRoute() { return <AdminAuthGate><AdminOverviewPage /></AdminAuthGate>; }
function AdminTournamentsRoute() { return <AdminAuthGate><AdminTournamentsPage /></AdminAuthGate>; }
function AdminTournamentDetailRoute() { return <AdminAuthGate><AdminTournamentDetailPage /></AdminAuthGate>; }
function AdminPaymentsRoute() { return <AdminAuthGate><AdminPaymentsPage /></AdminAuthGate>; }
function ClerkRoutedApp() {
  const [, setLocation] = useLocation();
  return <ClerkProvider publishableKey={clerkPubKey} proxyUrl={clerkProxyUrl} appearance={appearance} signInUrl={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`}
    localization={{ signIn: { start: { title: 'Welcome back', subtitle: 'Get back to your next lobby' } }, signUp: { start: { title: 'Join Keshu Tournaments', subtitle: 'Make your next match count' } } }}
    routerPush={to => setLocation(stripBase(to))} routerReplace={to => setLocation(stripBase(to), { replace: true })}>
    <QueryClientProvider client={queryClient}><TooltipProvider><ClerkQueryClientCacheInvalidator /><RoutedErrorBoundary><Switch>
      <Route path="/" component={HomeRedirect} />
      <Route path="/tournaments/:tournamentId" component={TournamentPage} />
      <Route path="/my-entries" component={MyEntriesRoute} />
      <Route path="/admin" component={AdminOverviewRoute} />
      <Route path="/admin/tournaments" component={AdminTournamentsRoute} />
      <Route path="/admin/tournaments/:tournamentId" component={AdminTournamentDetailRoute} />
      <Route path="/admin/registrations" component={AdminPaymentsRoute} />
      <Route path="/sign-in/*?" component={SignInPage} />
      <Route path="/sign-up/*?" component={SignUpPage} />
      <Route component={NotFound} />
    </Switch></RoutedErrorBoundary><Toaster /></TooltipProvider></QueryClientProvider>
  </ClerkProvider>;
}
function App() { return <WouterRouter base={basePath}><ClerkRoutedApp /></WouterRouter>; }
export default App;
