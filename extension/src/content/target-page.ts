import { applyTransfer } from "../core/transfer-applier";
import type { FillMessage } from "../shared/contract";
import type { FieldResult } from "../shared/report";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "rx:fill") return false;

  const request = message as FillMessage;
  const results: FieldResult[] = applyTransfer(
    document,
    request.metadata,
    request.mapping,
    request.fields,
  );
  sendResponse({ results });
  return true;
});
