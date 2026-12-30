alter table public.market_signals
  add column if not exists research_record_id uuid
  references public.research_records(id) on delete set null;

create index if not exists market_signals_research_record_idx
  on public.market_signals(research_record_id) where research_record_id is not null;
