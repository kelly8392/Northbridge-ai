import test from "node:test";
import assert from "node:assert/strict";
import { RESEARCH_AGENT_PLAN } from "../supabase/functions/_shared/research-agent-plan.ts";

test("Northbridge research pipeline defines exactly eleven unique agents", () => {
  assert.equal(RESEARCH_AGENT_PLAN.length, 11);
  assert.equal(new Set(RESEARCH_AGENT_PLAN.map((agent) => agent.name)).size, 11);
});

test("research pipeline keeps evidence, challenge and synthesis gates", () => {
  assert.equal(RESEARCH_AGENT_PLAN[0].name, "evidence_extractor");
  assert.equal(RESEARCH_AGENT_PLAN.filter((agent) => agent.output === "specialist").length, 8);
  assert.equal(RESEARCH_AGENT_PLAN.find((agent) => agent.output === "challenge")?.name, "adversarial_reviewer");
  assert.equal(RESEARCH_AGENT_PLAN.at(-1)?.name, "research_synthesizer");
});

test("every specialist has a non-empty bounded role instruction", () => {
  for (const agent of RESEARCH_AGENT_PLAN) {
    assert.ok(agent.role.length >= 80);
    assert.ok(agent.role.length <= 1000);
  }
});
