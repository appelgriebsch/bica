import { z } from "zod";
import { clearSessionValue, loadSessionValue, saveSessionValue } from "./session-storage";
import {
  isComplete,
  MAX_FRAME_CHARS,
  MAX_PARTS,
  MAX_UNLOCK_ATTEMPTS,
  PAYLOAD_CHARS,
} from "./transfer";
import { transferSchema } from "./transfer-schema";

const SEND_KEY = "bica.transfer-send.v1";
const RECEIVE_KEY = "bica.transfer-receive.v1";

const sendResumeSchema = z
  .object({
    session: z.object({
      frames: z.array(z.string().min(1).max(MAX_FRAME_CHARS)).min(1).max(MAX_PARTS),
      code: z.string().regex(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/),
      summary: z.string().max(1000),
      expiresAt: z.number().positive(),
    }),
    part: z.number().int().nonnegative(),
    paused: z.boolean(),
  })
  .refine((value) => value.part < value.session.frames.length);

const collectionSchema = z
  .object({
    sid: z.string().regex(/^[A-Z0-9]{4}$/),
    n: z.number().int().min(1).max(MAX_PARTS),
    parts: z.array(z.string().max(PAYLOAD_CHARS).nullable()),
  })
  .refine((value) => value.parts.length === value.n)
  .transform((value) => ({
    sid: value.sid,
    n: value.n,
    parts: value.parts.map((part) => part ?? undefined),
  }));

const receiveSessionSchema = z.object({
  collection: collectionSchema.nullable(),
  failures: z.number().int().min(0).max(MAX_UNLOCK_ATTEMPTS),
  expiresAt: z.number().positive(),
});

function receiveResumeSchema(today: string) {
  return z
    .object({
      view: z.enum(["scanning", "stalled", "code", "review", "save-failed"]),
      paused: z.boolean(),
      foreign: z.boolean(),
      expiresAt: z.number().positive(),
      session: receiveSessionSchema.nullable(),
      remote: transferSchema(today).shape.snapshot.nullable(),
      codeDraft: z.string().max(11),
    })
    .refine(
      (value) =>
        !["scanning", "stalled", "code"].includes(value.view) || value.session !== null,
    )
    .refine(
      (value) =>
        value.view !== "code" ||
        (value.session?.collection ? isComplete(value.session.collection) : false),
    )
    .refine(
      (value) =>
        !["review", "save-failed"].includes(value.view) || value.remote !== null,
    );
}

export type SendResume = z.infer<typeof sendResumeSchema>;
export type ReceiveResume = z.infer<ReturnType<typeof receiveResumeSchema>>;

export function loadSendResume(now = Date.now()): SendResume | "expired" | null {
  const value = loadSessionValue(SEND_KEY, sendResumeSchema);
  if (!value) return null;
  if (value.session.expiresAt <= now) {
    clearSendResume();
    return "expired";
  }
  return value;
}

export function saveSendResume(value: SendResume): void {
  saveSessionValue(SEND_KEY, value);
}

export function clearSendResume(): void {
  clearSessionValue(SEND_KEY);
}

export function loadReceiveResume(
  today: string,
  now = Date.now(),
): ReceiveResume | "expired" | null {
  const value = loadSessionValue(RECEIVE_KEY, receiveResumeSchema(today));
  if (!value) return null;
  if (value.expiresAt <= now) {
    clearReceiveResume();
    return "expired";
  }
  return value;
}

export function saveReceiveResume(value: ReceiveResume): void {
  saveSessionValue(RECEIVE_KEY, value);
}

export function clearReceiveResume(): void {
  clearSessionValue(RECEIVE_KEY);
}
