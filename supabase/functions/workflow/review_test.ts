import {addressLga, addressStreet, normalisePlace, requiresHandoff} from "./review.ts";

Deno.test("recognizes an explicit Lagos LGA and minimizes the street", () => {
  const address = "12 Allen Avenue, Ikeja LGA, Lagos";
  const lga = addressLga(address);
  if (lga !== "ikeja" || addressStreet(address, lga) !== "Allen Avenue") {
    throw new Error("Expected Ikeja and the street without a house number.");
  }
  if (addressLga("Ikeja Road, Lagos") !== null || normalisePlace("Eti-Osa LGA") !== "eti osa") {
    throw new Error("Expected an explicit LGA component and normalized punctuation.");
  }
});

Deno.test("requires handoff when core identity evidence is missing", () => {
  const checks = {found: true, verified: true, addressLga: "ikeja", photoAvailable: true};
  if (requiresHandoff({checks})) throw new Error("Complete evidence should be reviewable.");
  for (const missing of [
    {found: false}, {verified: false}, {addressLga: null}, {photoAvailable: false},
  ]) {
    if (!requiresHandoff({checks: {...checks, ...missing}})) {
      throw new Error("Missing evidence must require handoff.");
    }
  }
});
