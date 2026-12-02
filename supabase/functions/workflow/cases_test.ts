import {parseCreateCase} from "./cases.ts";
import {CourtId, Relationship} from "./states.ts";

const validCase = {
  court: CourtId.Ikeja,
  courtAreaLgas: [{code: "ikeja", name: "Ikeja"}],
  chargeNo: "SC-TEST-1",
  defendant: {fullName: "Test Defendant"},
  bondAmountNaira: 1000,
  bailGrantedAt: 1,
  suretiesRequired: 1,
};

Deno.test("case creation allows a missing nominator", () => {
  const parsed = parseCreateCase(validCase);
  if (Object.hasOwn(parsed, "nominator")) {
    throw new Error("A missing nominator should stay absent from the case record.");
  }
});

Deno.test("case creation validates all required nominator details as one object", () => {
  const nominator = {
    name: "Test Nominator",
    relationship: Relationship.Parent,
    phone: "08030000000",
    email: "nominator@example.test",
  };
  const parsed = parseCreateCase({...validCase, nominator});
  if (!parsed.nominator || parsed.nominator.name !== nominator.name || parsed.nominator.email !== nominator.email) {
    throw new Error("Valid nominator details were not normalized into the case.");
  }

  let rejected = false;
  try {
    parseCreateCase({...validCase, nominator: {name: "Incomplete"}});
  } catch {
    rejected = true;
  }
  if (!rejected) throw new Error("Partial nominator details must be rejected.");
});
