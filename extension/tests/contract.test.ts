import { describe, expect, it } from "vitest";

import {
  TRANSFER_CONTRACT_VERSION,
  isTransferRequest,
} from "../src/shared/contract";

describe("Transfer contract", () => {
  it("uses contract version 2 and recognizes a request with its requested fields", () => {
    expect(TRANSFER_CONTRACT_VERSION).toBe(2);
    expect(
      isTransferRequest({
        channel: "rx-transfer",
        version: 2,
        type: "transfer-request",
        transferId: "t-1",
        metadata: { description: "Opis" },
        fields: ["description"],
      }),
    ).toBe(true);
  });

  it("still relays a request with an unknown version so the background can report it", () => {
    expect(
      isTransferRequest({
        channel: "rx-transfer",
        version: 1,
        type: "transfer-request",
        transferId: "t-old",
        metadata: {},
      }),
    ).toBe(true);
  });
});
