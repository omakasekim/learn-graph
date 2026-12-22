import { describe, expect, it } from "vitest";
import { sanitizeMastery } from "../src/core/learnGraphEngine";

describe("stored mastery progress", () => {
  it("keeps only known node ids with a valid status", () => {
    expect(sanitizeMastery({ "net-http": "mastered", "algo-ds": "learning", "cs-intro": "todo" })).toEqual({
      "net-http": "mastered",
      "algo-ds": "learning",
      "cs-intro": "todo",
    });
    expect(sanitizeMastery({ "net-http": "bogus", "algo-ds": 3, "no-such-node": "mastered", __proto__x: "mastered" })).toEqual({});
  });

  it("returns null for values that are not a progress object, so defaults apply", () => {
    for (const v of [null, 3, "mastered", ["net-http"], undefined]) expect(sanitizeMastery(v)).toBeNull();
  });
});
