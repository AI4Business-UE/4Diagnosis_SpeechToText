import { describe, expect, it } from "vitest";

import { applyTransfer } from "../src/core/transfer-applier";
import type { MappingSet } from "../src/shared/config";

const mapping: MappingSet = {
  organ: { selectors: ["#field-organ"], label: "Badany narząd" },
  name: { selectors: ["#field-name"], label: "Imię i nazwisko" },
  age: { selectors: ["#field-age"], label: "Wiek" },
  pesel: { selectors: ["#field-pesel"], label: "PESEL" },
  description: { selectors: ["#field-description"], label: "Opis badania" },
};

function fixture(html: string): Document {
  document.body.innerHTML = html;
  return document;
}

describe("applyTransfer", () => {
  it("fills and reports only the requested fields, leaving other Target Page controls untouched", () => {
    const doc = fixture(`
      <input id="field-organ" value="" />
      <input id="field-name" value="" />
      <input id="field-age" value="" />
      <input id="field-pesel" value="" />
      <textarea id="field-description"></textarea>
    `);

    const results = applyTransfer(
      doc,
      {
        organ: "Wątroba",
        name: "Jan Kowalski",
        age: "45",
        pesel: "75010101234",
        description: "Opis makroskopowy",
      },
      mapping,
      ["description"],
    );

    expect(results).toEqual([
      { field: "description", status: "filled", strategy: "selector" },
    ]);
    expect((doc.getElementById("field-description") as HTMLTextAreaElement).value).toBe(
      "Opis makroskopowy",
    );
    expect((doc.getElementById("field-organ") as HTMLInputElement).value).toBe("");
    expect((doc.getElementById("field-name") as HTMLInputElement).value).toBe("");
    expect((doc.getElementById("field-age") as HTMLInputElement).value).toBe("");
    expect((doc.getElementById("field-pesel") as HTMLInputElement).value).toBe("");
  });

  it("reports not_found for a requested field missing on the Target Page", () => {
    const doc = fixture(`<input id="field-organ" />`);

    const results = applyTransfer(doc, { description: "Opis" }, mapping, ["description"]);

    expect(results).toEqual([{ field: "description", status: "not_found" }]);
  });
});
