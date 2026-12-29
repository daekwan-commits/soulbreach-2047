import type { DialogueChoiceData, EndingRuleData, LifepathId, MasterData } from './dataLoader';
import { forbidden, notFound } from './errors';

export const MIN_FACTION_REP = -100;
export const MAX_FACTION_REP = 100;
export const MIN_NPC_TRUST = 0;
export const MAX_NPC_TRUST = 100;
const FALLBACK_ENDING_ID = 'ending_civic_liberation';

export interface NarrativeSnapshot {
  flags: string[];
  factionReputation: Record<string, number>;
  npcTrust: Record<string, number>;
  npcBetrayed: Record<string, boolean>;
}

export interface EndingEvaluationResult {
  endingId: string;
  titleKey: string;
  summaryKey: string;
  epilogueKey: string;
  priority: number;
  isEligible: boolean;
  usedFallback: boolean;
  score: number;
  missingRequirements: string[];
}

export interface EndingsResolution {
  resolvedEnding: EndingEvaluationResult;
  endings: EndingEvaluationResult[];
}

export interface ValidatedChoice {
  dialogueId: string;
  nodeId: string;
  choice: DialogueChoiceData;
}

export function clampFactionRep(value: number): number {
  if (value < MIN_FACTION_REP) return MIN_FACTION_REP;
  if (value > MAX_FACTION_REP) return MAX_FACTION_REP;
  return Math.trunc(value);
}

export function clampNpcTrust(value: number): number {
  if (value < MIN_NPC_TRUST) return MIN_NPC_TRUST;
  if (value > MAX_NPC_TRUST) return MAX_NPC_TRUST;
  return Math.trunc(value);
}

export function validateDialogueChoice(
  masterData: MasterData,
  dialogueId: string,
  nodeId: string,
  choiceId: string,
  playerLifepath: LifepathId | null
): ValidatedChoice {
  const dialogue = masterData.dialogueById.get(dialogueId);
  if (!dialogue) {
    throw notFound('DIALOGUE_NOT_FOUND', `Dialogue not found: ${dialogueId}`);
  }

  const node = dialogue.nodes.find((n) => n.id === nodeId);
  if (!node) {
    throw notFound('NODE_NOT_FOUND', `Node '${nodeId}' not found in dialogue '${dialogueId}'.`);
  }

  const choice = node.choices.find((c) => c.id === choiceId);
  if (!choice) {
    throw notFound('CHOICE_NOT_FOUND', `Choice '${choiceId}' not found in node '${dialogueId}.${nodeId}'.`);
  }

  if (choice.lifepathCheck && playerLifepath !== choice.lifepathCheck) {
    throw forbidden(
      'LIFEPATH_REQUIRED',
      `Choice '${choiceId}' requires lifepath '${choice.lifepathCheck}'.`,
      { requiredLifepath: choice.lifepathCheck, currentLifepath: playerLifepath }
    );
  }

  return { dialogueId, nodeId, choice };
}

export function evaluateAllEndings(
  snapshot: NarrativeSnapshot,
  rules: EndingRuleData[]
): EndingEvaluationResult[] {
  const flagSet = new Set(snapshot.flags);

  const evaluations = rules.map((rule): EndingEvaluationResult => {
    const missingRequirements: string[] = [];
    let metCount = 0;

    for (const flag of rule.requiredFlags) {
      if (flagSet.has(flag)) {
        metCount += 1;
      } else {
        missingRequirements.push(`flag:${flag}`);
      }
    }

    for (const flag of rule.forbiddenFlags) {
      if (!flagSet.has(flag)) {
        metCount += 1;
      } else {
        missingRequirements.push(`forbidden_flag:${flag}`);
      }
    }

    for (const [factionId, minRep] of Object.entries(rule.minFactionRep)) {
      const current = snapshot.factionReputation[factionId] ?? 0;
      if (current >= minRep) {
        metCount += 1;
      } else {
        missingRequirements.push(`faction:${factionId}>=${minRep}`);
      }
    }

    for (const [npcId, minTrust] of Object.entries(rule.minNpcTrust)) {
      const current = snapshot.npcTrust[npcId] ?? 0;
      if (current >= minTrust) {
        metCount += 1;
      } else {
        missingRequirements.push(`npc_trust:${npcId}>=${minTrust}`);
      }
    }

    const isEligible = missingRequirements.length === 0;
    return {
      endingId: rule.id,
      titleKey: rule.titleKey,
      summaryKey: rule.summaryKey,
      epilogueKey: rule.epilogueKey,
      priority: rule.priority,
      isEligible,
      usedFallback: false,
      score: isEligible ? rule.priority * 100 + metCount : metCount,
      missingRequirements,
    };
  });

  evaluations.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.endingId < b.endingId ? -1 : a.endingId > b.endingId ? 1 : 0;
  });

  return evaluations;
}

export function resolveEndings(
  snapshot: NarrativeSnapshot,
  rules: EndingRuleData[]
): EndingsResolution {
  const endings = evaluateAllEndings(snapshot, rules);
  const eligible = endings.find((e) => e.isEligible);
  if (eligible) {
    return { resolvedEnding: eligible, endings };
  }

  const fallbackCandidate = endings.find((e) => e.endingId === FALLBACK_ENDING_ID);
  if (fallbackCandidate) {
    const resolvedFallback: EndingEvaluationResult = {
      ...fallbackCandidate,
      usedFallback: true,
    };
    return { resolvedEnding: resolvedFallback, endings };
  }

  return {
    resolvedEnding: {
      endingId: FALLBACK_ENDING_ID,
      titleKey: 'ending.civic_liberation.title',
      summaryKey: 'ending.civic_liberation.summary',
      epilogueKey: 'ending.civic_liberation.epilogue',
      priority: 0,
      isEligible: false,
      usedFallback: true,
      score: 0,
      missingRequirements: ['fallback:no_eligible_ending'],
    },
    endings,
  };
}
