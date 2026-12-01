import {
  annualPriceCentsFor,
  annualPriceParenthetical,
  annualPricePhrase,
  extraLocationsFor,
  formatDollars,
} from "../src/lib/pricing";
import {
  bucketForCount,
  countRangeForBucket,
  exceptionFitsRatio,
  isBelowIcpFloor,
  parseLocationCount,
} from "../src/lib/icp";

// Location-based pricing + ICP floor (December 2026, see docs/CLAIMS.md).
// Pure functions, no DB — nothing to clean up.

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

function main() {
  console.log("Price by location count (base covers 3, +$1,200/yr each extra):");
  assert(annualPriceCentsFor(null) === 478800, "unknown count (legacy operator) -> base $4,788");
  assert(annualPriceCentsFor(1) === 478800, "1 location (exception) -> base $4,788");
  assert(annualPriceCentsFor(3) === 478800, "3 locations -> $4,788");
  assert(annualPriceCentsFor(4) === 598800, "4 locations -> $5,988");
  assert(annualPriceCentsFor(5) === 718800, "5 locations -> $7,188");
  assert(annualPriceCentsFor(10) === 1318800, "10 locations -> $13,188");
  assert(extraLocationsFor(3) === 0 && extraLocationsFor(7) === 4, "extra locations = count - 3, floored at 0");

  console.log("\nCustomer-facing phrasing:");
  assert(formatDollars(478800) === "$4,788", "formatDollars");
  assert(
    annualPricePhrase(3) === "$4,788 a year (about $399 a month), covering up to 3 locations",
    `phrase at 3: ${annualPricePhrase(3)}`,
  );
  assert(
    annualPricePhrase(5) === "$7,188 a year (about $599 a month) for your 5 locations",
    `phrase at 5: ${annualPricePhrase(5)}`,
  );
  assert(annualPriceParenthetical(4) === "about $499 a month, for your 4 locations", "parenthetical at 4");
  assert(
    annualPricePhrase(null) === "$4,788 a year (about $399 a month), every location included",
    "legacy operator (no count) keeps the all-locations wording they signed up under",
  );

  console.log("\nICP floor + parsing:");
  assert(isBelowIcpFloor(2) && !isBelowIcpFloor(3), "floor is 3");
  assert(parseLocationCount("4") === 4, "parses a plain number");
  assert(parseLocationCount("0") === null && parseLocationCount("-1") === null, "rejects 0 and negatives");
  assert(parseLocationCount("3.5") === null && parseLocationCount("abc") === null, "rejects decimals and text");
  assert(parseLocationCount("201") === null, "rejects above MAX_LOCATIONS");
  assert(bucketForCount(2) === "1-2" && bucketForCount(3) === "3-5" && bucketForCount(16) === "16+", "bucketForCount");
  assert(countRangeForBucket("6-10")?.min === 6 && countRangeForBucket("16+")?.max === null, "countRangeForBucket");

  console.log("\nException cap (1 in 5 closes):");
  assert(!exceptionFitsRatio(0, 0), "no closes yet -> no exception");
  assert(!exceptionFitsRatio(3, 0), "3 in-ICP closes -> still no exception (would be 1 in 4)");
  assert(exceptionFitsRatio(4, 0), "4 in-ICP closes -> first exception allowed (1 in 5)");
  assert(!exceptionFitsRatio(5, 1), "1 exception out of 5 -> second one blocked");
  assert(exceptionFitsRatio(9, 1), "9 closes incl. 1 exception -> second allowed (2 in 10)");

  console.log("\nLocation pricing smoke test PASSED.");
}

main();
