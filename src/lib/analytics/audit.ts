import type { Actor, InspectionEvent, Snapshot } from "xstate";
import type { kycMachine } from "../../machines/kycMachine";
import {
  kycStates,
  type KycEvent,
  type KycState,
} from "../../machines/kycMachine.types";

type AuditEvent = KycEvent["type"];

export type AuditEntry = {
  at: string;
  from: KycState;
  to: KycState;
  event: AuditEvent;
  outcome?: string;
};

const auditEvents: readonly AuditEvent[] = [
  "START",
  "CHOOSE_PHONE",
  "CHOOSE_THIS_DEVICE",
  "PHONE_CONNECTED",
  "DOC_CAPTURED",
  "DOC_VALID",
  "DOC_INVALID",
  "UPLOAD_FAILED",
  "SELFIE_CAPTURED",
  "LIVENESS_PASSED",
  "MATCHED",
  "NO_MATCH",
  "SUBMIT",
  "VERIFIED",
  "REJECTED",
  "RETAKE",
  "HANDBACK",
  "SESSION_EXPIRED",
  "RESTART",
];

// A subscriber snapshot has no event. @xstate.snapshot carries the event that
// caused the update. Source: https://stately.ai/docs/inspection
export function subscribeAudit(actor: Actor<typeof kycMachine>) {
  const audit: AuditEntry[] = [];
  watchAudit(actor, (entry) => audit.push(entry));
  return audit;
}

export function persistSessionAudit(actor: Actor<typeof kycMachine>) {
  if (typeof window === "undefined") {
    return;
  }
  const origin = window.location?.origin;
  if (!origin || origin === "null") {
    return;
  }
  return watchAudit(actor, (entry) => {
    void fetch(`${origin}/api/session/audit`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(entry),
    }).catch(() => undefined);
  });
}

function watchAudit(
  actor: Actor<typeof kycMachine>,
  onEntry: (entry: AuditEntry) => void,
) {
  let from = stateName(actor.getSnapshot());

  actor.system.inspect((inspection: InspectionEvent) => {
    if (
      inspection.type !== "@xstate.snapshot" ||
      inspection.actorRef !== actor
    ) {
      return;
    }
    const to = stateName(inspection.snapshot);
    const event = auditEvent(inspection.event.type);
    if (!from || !to || !event || from === to) {
      return;
    }
    onEntry({
      at: new Date().toISOString(),
      from,
      to,
      event,
    });
    from = to;
  });
}

function stateName(snapshot: Snapshot<unknown>): KycState | undefined {
  if (!("value" in snapshot) || typeof snapshot.value !== "string") {
    return undefined;
  }
  return kycStates.find((state) => state === snapshot.value);
}

function auditEvent(type: string): AuditEvent | undefined {
  return auditEvents.find((event) => event === type);
}
