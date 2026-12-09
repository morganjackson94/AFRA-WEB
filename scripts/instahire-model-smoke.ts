import {
  buildAssembledQuestions,
  decodeAnswer,
  evaluateDisqualification,
  isInstahireModel,
  KNOCKOUT_QUESTIONS,
  screenOutSlugs,
  snapshotAnswers,
  WORK_AUTH_QUESTION,
} from "../src/lib/screeningQuestions";

// No DB involved: a pure library test of the two screening models
// (Operator.screeningModel). Same assert()/exit-1-on-failure convention as
// screening-questions-smoke.ts. Run: npx tsx scripts/instahire-model-smoke.ts

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

const PICKS = ["no_weekends", "under_6mo_experience"];
const ROLES = ["Server", "Line Cook"];

function main() {
  console.log("1) Model detection:");
  assert(isInstahireModel("instahire"), `"instahire" is the instahire model`);
  assert(!isInstahireModel("knockouts"), `"knockouts" is not`);
  assert(!isInstahireModel(null) && !isInstahireModel(undefined), "missing model falls back to knockouts");

  console.log("2) Instahire asks no work-authorization question, keeps the operator's picks as questions:");
  const insta = buildAssembledQuestions("Server", PICKS, ROLES, "instahire");
  assert(!insta.some((q) => q.key === WORK_AUTH_QUESTION.key), "work_auth is not in the instahire set");
  const pickedKeys = KNOCKOUT_QUESTIONS.filter((q) =>
    q.conditionalDisqualifiers!.some((c) => PICKS.includes(c.slug)),
  ).map((q) => q.key);
  for (const k of pickedKeys) assert(insta.some((q) => q.key === k), `${k} is still asked`);

  console.log("3) Knockouts model is unchanged:");
  const ko = buildAssembledQuestions("Server", PICKS, ROLES, "knockouts");
  const legacy = buildAssembledQuestions("Server", PICKS, ROLES);
  assert(ko[0].key === WORK_AUTH_QUESTION.key, "work_auth is first for knockouts");
  assert(JSON.stringify(ko) === JSON.stringify(legacy), "knockouts set equals the set built with no model (old call sites)");

  console.log("4) Nobody is screened out under instahire, even with every 'No':");
  const allNo: Record<string, string> = Object.fromEntries(pickedKeys.map((k) => [k, "B"]));
  const instaSet = { roleTitle: "Server", questions: insta };
  assert(screenOutSlugs("instahire", PICKS).length === 0, "screenOutSlugs is empty for instahire");
  assert(
    !evaluateDisqualification(instaSet, allNo, screenOutSlugs("instahire", PICKS)),
    "all-No answers do not disqualify under instahire",
  );
  const snap = snapshotAnswers(instaSet, allNo, screenOutSlugs("instahire", PICKS)) ?? [];
  assert(snap.length === pickedKeys.length && snap.every((a) => !a.disqualifying), "snapshot marks nothing as screened out");
  const decoded = decodeAnswer(instaSet, pickedKeys[0], "B", screenOutSlugs("instahire", PICKS));
  assert(!!decoded && !decoded.disqualifying, "decodeAnswer marks a No as not disqualifying");

  console.log("5) Knockouts still screen out as before:");
  const koSet = { roleTitle: "Server", questions: ko };
  assert(screenOutSlugs("knockouts", PICKS).join() === PICKS.join(), "screenOutSlugs keeps the picks for knockouts");
  assert(evaluateDisqualification(koSet, allNo, screenOutSlugs("knockouts", PICKS)), "a picked No disqualifies");
  assert(evaluateDisqualification(koSet, { work_auth: "B" }, []), "work_auth No still disqualifies");

  console.log("\nAll instahire-model checks passed.");
}

try {
  main();
} catch (err) {
  console.error(err);
  process.exit(1);
}
