import type { Judgment } from "@/db/schema";
import { ACTION_LABEL, AI_LABEL, LABEL_BY_CATEGORY, type CategoryId, type PolicyConfig } from "@/lib/policy/schema";

/**
 * Turn one Jev judgment into label changes under the user's policy. Mail that needs an answer or an action is flagged
 * and stays in the inbox, however automated it looks: an invitation or a "your project will be paused" notice reads as
 * automated and still needs you. Only mail that needs nothing is archived.
 */
export function decide(j: Judgment, policy: PolicyConfig, labels: Record<string, string>): { add: string[]; remove: string[]; actions: string[] } {
  const add: string[] = [];
  const remove: string[] = [];
  const actions: string[] = [];
  const cat = j.category as CategoryId;
  const confident = j.categoryConfidence >= policy.ai.labelConfidence && cat !== "other";
  const labelName = LABEL_BY_CATEGORY[cat];
  if (confident && labelName && labels[labelName]) {
    add.push(labels[labelName], labels[AI_LABEL]);
    actions.push(`label:${labelName}`);
  }
  if (j.needsAction >= policy.ai.flagActionThreshold && !j.repliedAfter) {
    add.push(labels[ACTION_LABEL]);
    actions.push("flag:action");
  } else if (confident && policy.ai.archiveAutomated && j.automated >= policy.ai.archiveAutomatedThreshold && policy.ai.archiveCategories.includes(cat)) {
    remove.push("INBOX");
    actions.push("archive");
  }
  return { add, remove, actions };
}
