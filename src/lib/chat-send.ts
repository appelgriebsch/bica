import type { ChatResult } from "@/lib/chat-core";
import { chatErrorMessage } from "@/lib/chat-messages";

export type Turn = { role: "user" | "assistant"; content: string };

export type SendChatLineInput = {
  text: string;
  turns: Turn[];
  token: () => Promise<string>;
  send: (input: {
    messages: Turn[];
    turnstileToken?: string;
  }) => Promise<ChatResult>;
};

export type SendChatLineResult = {
  turns: Turn[];
  draft: string;
  error: string | null;
};

export async function sendChatLine({
  text,
  turns,
  token,
  send,
}: SendChatLineInput): Promise<SendChatLineResult> {
  const nextTurns: Turn[] = [...turns, { role: "user", content: text }];
  const first = nextTurns.filter((t) => t.role === "user").length === 1;
  try {
    let res = await send({
      messages: nextTurns,
      turnstileToken: first ? await token() : undefined,
    });
    if (!res.ok && res.error === "challenge_required" && !first) {
      res = await send({ messages: nextTurns, turnstileToken: await token() });
    }
    if (!res.ok) {
      return { turns, draft: text, error: chatErrorMessage(res) };
    }
    return {
      turns: [...nextTurns, { role: "assistant", content: res.text }],
      draft: "",
      error: null,
    };
  } catch {
    return { turns, draft: text, error: "Could not send. Try again." };
  }
}
