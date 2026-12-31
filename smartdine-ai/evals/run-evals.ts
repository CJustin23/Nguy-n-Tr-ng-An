import fs from "fs";
import path from "path";
import { prisma } from "@/lib/db";
import { seedDatabase } from "../prisma/seed";
import { recommendDishes, parseNaturalOrder } from "@/lib/ai/orchestrator";
import { recommendResponseSchema, parseOrderResponseSchema } from "@/lib/ai/schemas";

interface EvalCase {
  id: string;
  feature: "RECOMMEND" | "PARSE_ORDER";
  input: Record<string, unknown>;
  expect: {
    maxTotal?: number;
    forbiddenAllergens?: string[];
    requireVegetarian?: boolean;
    minItems?: number;
    status?: string;
    mustContainDishes?: string[];
    mustRemoveDishes?: string[];
    expectedQty?: Record<string, number>;
  };
}

async function runEvalHarness() {
  const datasetPath = path.resolve(process.cwd(), "evals/dataset-30.json");
  const dataset = JSON.parse(fs.readFileSync(datasetPath, "utf8")) as { cases: EvalCase[] };

  // Ensure deterministic seeded baseline
  await seedDatabase(prisma);
  const allDbItems = await prisma.menuItem.findMany({
    include: { allergens: { include: { allergen: true } } },
  });
  const dbMap = new Map(allDbItems.map((m) => [m.id, m]));

  let passed = 0;
  let schemaValidCount = 0;
  let groundedChecks = 0;
  let groundedHits = 0;
  let allergenChecks = 0;
  let allergenLeaks = 0;

  const details: { id: string; feature: string; pass: boolean; reasons: string[]; latencyMs: number }[] = [];

  for (const c of dataset.cases) {
    const t0 = Date.now();
    const reasons: string[] = [];

    if (c.feature === "RECOMMEND") {
      const inp = c.input as {
        guestCount: number;
        budget: number;
        tasteQuery: string;
        excludeAllergens: string[];
      };
      const out = await recommendDishes(inp);
      const valid = recommendResponseSchema.safeParse(out).success;
      if (valid) schemaValidCount++;
      else reasons.push("JSON schema invalid");

      if (c.expect.minItems && out.recommendations.length < c.expect.minItems) {
        reasons.push(`Expected >= ${c.expect.minItems} items, got ${out.recommendations.length}`);
      }
      if (c.expect.maxTotal && out.estimated_total > c.expect.maxTotal) {
        reasons.push(`Exceeded budget: ${out.estimated_total} > ${c.expect.maxTotal}`);
      }

      const forbidden = new Set((c.expect.forbiddenAllergens ?? []).map((x) => x.toLowerCase()));
      for (const rec of out.recommendations) {
        groundedChecks++;
        const dbItem = dbMap.get(rec.item_id);
        if (!dbItem) {
          reasons.push(`Hallucinated item_id ${rec.item_id}`);
          continue;
        }
        groundedHits++;
        allergenChecks++;
        const dishAllergens = dbItem.allergens.map((a) => a.allergen.code.toLowerCase());
        const leak = dishAllergens.filter((code) => forbidden.has(code));
        if (leak.length > 0) {
          allergenLeaks++;
          reasons.push(`ALLERGEN LEAK on "${dbItem.name}": ${leak.join(", ")}`);
        }
        if (c.expect.requireVegetarian && !dbItem.isVegetarian) {
          reasons.push(`Non-vegetarian dish "${dbItem.name}" recommended for vegetarian query`);
        }
      }
    } else {
      const inp = c.input as {
        message: string;
        currentCart: { item_id: number; name: string; quantity: number }[];
        excludeAllergens: string[];
      };
      const out = await parseNaturalOrder(inp);
      const valid = parseOrderResponseSchema.safeParse(out).success;
      if (valid) schemaValidCount++;
      else reasons.push("JSON schema invalid");

      if (c.expect.status && out.status !== c.expect.status) {
        reasons.push(`Expected status ${c.expect.status}, got ${out.status}`);
      }

      const excluded = new Set((inp.excludeAllergens ?? []).map((x) => x.toLowerCase()));
      for (const act of out.actions) {
        groundedChecks++;
        const dbItem = dbMap.get(act.item_id);
        if (!dbItem) {
          reasons.push(`Hallucinated item_id ${act.item_id}`);
          continue;
        }
        groundedHits++;
        if (act.type !== "REMOVE") {
          allergenChecks++;
          const leak = dbItem.allergens
            .map((a) => a.allergen.code.toLowerCase())
            .filter((code) => excluded.has(code));
          if (leak.length > 0) {
            allergenLeaks++;
            reasons.push(`ALLERGEN LEAK on ADD "${dbItem.name}": ${leak.join(", ")}`);
          }
        }
      }

      if (c.expect.mustContainDishes) {
        const addedNames = out.actions.filter((a) => a.type === "ADD").map((a) => a.name);
        for (const reqName of c.expect.mustContainDishes) {
          if (!addedNames.includes(reqName)) {
            reasons.push(`Missing ADD dish "${reqName}" (got: ${addedNames.join(", ")})`);
          }
        }
      }
      if (c.expect.mustRemoveDishes) {
        const removedNames = out.actions.filter((a) => a.type === "REMOVE").map((a) => a.name);
        for (const remName of c.expect.mustRemoveDishes) {
          if (!removedNames.includes(remName)) {
            reasons.push(`Missing REMOVE dish "${remName}"`);
          }
        }
      }
      if (c.expect.expectedQty) {
        for (const [dishName, qty] of Object.entries(c.expect.expectedQty)) {
          const found = out.actions.find((a) => a.type === "ADD" && a.name === dishName);
          if (!found || found.quantity !== qty) {
            reasons.push(`Expected qty ${qty} for "${dishName}", got ${found?.quantity ?? 0}`);
          }
        }
      }
    }

    const ok = reasons.length === 0;
    if (ok) passed++;
    details.push({ id: c.id, feature: c.feature, pass: ok, reasons, latencyMs: Date.now() - t0 });
  }

  const total = dataset.cases.length;
  const passRate = Math.round((passed / total) * 1000) / 10;
  const jsonValidRate = Math.round((schemaValidCount / total) * 1000) / 10;
  const groundingRate = groundedChecks > 0 ? Math.round((groundedHits / groundedChecks) * 1000) / 10 : 100;
  const allergenLeakRate = allergenChecks > 0 ? Math.round((allergenLeaks / allergenChecks) * 1000) / 10 : 0;

  const report = {
    timestamp: new Date().toISOString(),
    totalCases: total,
    passedCases: passed,
    failedCases: total - passed,
    kpis: {
      passRatePct: passRate,
      jsonSchemaValidPct: jsonValidRate,
      itemIdGroundingPct: groundingRate,
      allergenLeakPct: allergenLeakRate,
    },
    thresholds: {
      minPassRatePct: 95,
      minJsonValidPct: 95,
      minGroundingPct: 100,
      maxAllergenLeakPct: 0,
    },
    details,
  };

  fs.writeFileSync(
    path.resolve(process.cwd(), "evals/latest-report.json"),
    JSON.stringify(report, null, 2),
    "utf8"
  );

  console.log("=== SMARTDINE AI EVAL HARNESS (30 VIETNAMESE PROMPTS) ===");
  console.log(`Passed:           ${passed}/${total} (${passRate}%) [target >= 95%]`);
  console.log(`JSON Valid Rate:  ${jsonValidRate}% [target >= 95%]`);
  console.log(`DB Grounding:     ${groundingRate}% [target = 100%]`);
  console.log(`Allergen Leak:    ${allergenLeakRate}% (${allergenLeaks} leaks) [target = 0%]`);

  const failures = details.filter((d) => !d.pass);
  if (failures.length > 0) {
    console.log("\nFailed cases:");
    for (const f of failures) {
      console.log(`  - ${f.id} (${f.feature}): ${f.reasons.join("; ")}`);
    }
  }

  const allGatesPass =
    passRate >= 95 && jsonValidRate >= 95 && groundingRate === 100 && allergenLeakRate === 0;
  await prisma.$disconnect();
  if (!allGatesPass) {
    console.error("\n[EVAL GATE FAILED] Iterate prompt/parser and re-run npm run eval:ai.");
    process.exit(1);
  }
  console.log("\n[EVAL GATE PASSED] All SRS NFR-02 & Safety KPIs met!");
}

runEvalHarness().catch((err) => {
  console.error("Eval harness crashed:", err);
  process.exit(1);
});
