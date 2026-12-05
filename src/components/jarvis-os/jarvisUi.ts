/** Shared class names for the JARVIS views, matching the /buddy dark command palette. */
export const jx = {
  card: 'rounded-2xl border border-white/10 bg-[#10151d]/90 p-4 sm:p-5',
  cardTight: 'rounded-xl border border-white/10 bg-[#0d1219] p-3',
  h2: 'text-sm font-semibold tracking-wide text-slate-100',
  label: 'text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400',
  muted: 'text-xs text-slate-400',
  body: 'text-sm text-slate-200',
  btn: 'inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 transition disabled:opacity-40 cursor-pointer',
  btnPrimary:
    'inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-black transition disabled:opacity-40 cursor-pointer',
  btnDanger:
    'inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-200 transition cursor-pointer',
  input:
    'w-full rounded-lg border border-white/12 bg-[#0b1017] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60',
  chip: (active: boolean) =>
    `inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition cursor-pointer ${
      active ? 'border-amber-400/60 bg-amber-500/15 text-amber-200' : 'border-white/10 bg-[#10151d] text-slate-300 hover:bg-white/10'
    }`,
};
