create index if not exists research_jobs_output_record_idx
  on public.research_jobs(output_record_id) where output_record_id is not null;
create index if not exists research_records_methodology_idx
  on public.research_records(methodology_id, methodology_version);
