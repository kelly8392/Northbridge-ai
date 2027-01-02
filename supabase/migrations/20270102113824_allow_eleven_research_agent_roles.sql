alter table public.research_agent_runs
  drop constraint if exists research_agent_runs_agent_name_check;

alter table public.research_agent_runs
  add constraint research_agent_runs_agent_name_check
  check (agent_name in (
    'evidence_extractor',
    'data_quality_analyst',
    'market_regime_analyst',
    'price_structure_analyst',
    'liquidity_orderflow_analyst',
    'volatility_analyst',
    'fundamental_news_analyst',
    'cross_asset_analyst',
    'risk_scenario_analyst',
    'adversarial_reviewer',
    'research_synthesizer'
  ));
