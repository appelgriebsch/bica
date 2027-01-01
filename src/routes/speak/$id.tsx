import { createFileRoute } from "@tanstack/react-router";
import { BookmarkPlus, Check, Flag, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { DetailHeader, DetailScreen } from "@/components/detail-header";
import { Pt } from "@/components/pt";
import { MicButton, NO_SPEECH_NOTE, type MicPhase } from "@/components/mic-button";
import { SaveWordPanel } from "@/components/save-word-panel";
import { SceneReview } from "@/components/scene-review";
import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/speak-button";
import { speakScenarios } from "@/data/curriculum";
import { chatCardId, clampSelection, glossOf, needsGlossCaveat } from "@/lib/chat-words";
import { MAX_CHAT_MESSAGES, MAX_TOTAL_CHARS, type Correction } from "@/lib/chat-core";
import { reviewScene, sendChat } from "@/lib/chat-server";
import { sendChatLine, type Turn } from "@/lib/chat-send";
import { chatErrorMessage } from "@/lib/chat-messages";
import { announce, useOnline } from "@/lib/online";
import { useProgress } from "@/lib/progress-store";
import { useSpeechInputSupport } from "@/lib/speech-input";
import { createTurnstile } from "@/lib/turnstile";
import { sceneImageFor } from "@/lib/scene-image";
import { useVisualViewportKeyboardOffset } from "@/lib/visual-viewport";
import { cn } from "@/lib/utils";
import { OnlineOnly } from "@/components/online-only";

export const Route = createFileRoute("/speak/$id")({ component: SpeakScene });

type ReviewState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; corrections: Correction[] }
  | { status: "error"; message: string };

function SpeakScene() {
  const { id } = Route.useParams();
  const scenario = useMemo(() => speakScenarios.find((s) => s.id === id), [id]);
  const online = useOnline();
  const keyboardOffset = useVisualViewportKeyboardOffset();
  const [turns, setTurns] = useState<Turn[]>(() =>
    scenario
      ? [
          {
            role: "assistant",
            content: `${scenario.openerPt}\n(${scenario.openerEn})`,
          },
        ]
      : [],
  );
  const [draft, setDraft] = useState("");
  // #83 (ADR 0020): spoken answers — the mic streams the pt-PT transcript into `draft`.
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // #80 (ADR 0019): save a partner line/word to Palavras; saving is local, works offline and while busy.
  const savedWords = useProgress((s) => s.savedWords);
  const saveChatWord = useProgress((s) => s.saveChatWord);
  const [panelFor, setPanelFor] = useState<{ index: number; pt: string } | null>(null);
  // #143: floating chip at a selection inside an assistant bubble (viewport coords).
  const [chip, setChip] = useState<{ index: number; pt: string; top: number; left: number } | null>(
    null,
  );
  // #131 (ADR 0017): the end-of-scene corrections review, session-only.
  const [review, setReview] = useState<ReviewState>({ status: "idle" });
  // #222 (D3) + #309: without on-device pt-PT recognition the mic is hidden; this
  // shows the reason. `phase` comes from the MicButton (preparing/ready/listening).
  const speechSupport = useSpeechInputSupport();
  const [phase, setPhase] = useState<MicPhase>("idle");
  // #35: the Turnstile widget (invisible unless Cloudflare wants an interaction).
  const challengeEl = useRef<HTMLDivElement>(null);
  const micStop = useRef<(() => void) | null>(null);
  const turnstile = useRef<ReturnType<typeof createTurnstile> | null>(null);
  const token = () => {
    turnstile.current ??= createTurnstile(challengeEl.current!);
    return turnstile.current.token();
  };

  // #143 (ADR 0019): track a non-empty selection whose anchor is inside an assistant
  // bubble; the chip anchors at the selection's bounding rect. Removed with the view.
  useEffect(() => {
    setChip(null);
    const ac = new AbortController();
    const onSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return setChip(null);
      const text = sel.toString();
      if (!text.trim()) return setChip(null);
      const anchor = sel.anchorNode;
      const el = anchor
        ? anchor.nodeType === Node.ELEMENT_NODE
          ? (anchor as Element)
          : anchor.parentElement
        : null;
      const bubble = el?.closest("li[data-bubble]");
      const index = bubble ? Number(bubble.getAttribute("data-bubble")) : -1;
      const turn = turns[index];
      if (
        !bubble ||
        bubble.getAttribute("data-role") !== "assistant" ||
        !turn ||
        turn.role !== "assistant"
      ) {
        return setChip(null);
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      const top =
        rect.bottom + 56 > window.innerHeight ? Math.max(8, rect.top - 48) : rect.bottom + 6;
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - 180));
      setChip({ index, pt: text.trim(), top, left });
    };
    document.addEventListener("selectionchange", onSelection, { signal: ac.signal });
    return () => ac.abort();
  }, [turns]);

  // #151 (l3): the Finish button disables while loading and the panel unmounts
  // on restart — move focus to the status/panel instead of dropping to <body>.
  useEffect(() => {
    if (review.status === "loading") document.getElementById("scene-review-status")?.focus();
    else if (review.status === "done") document.getElementById("scene-review-heading")?.focus();
    else if (review.status === "error") document.getElementById("scene-review-error")?.focus();
  }, [review.status]);

  if (!scenario) {
    return (
      <DetailScreen header={<DetailHeader back={{ to: "/speak", label: "Back" }} />}>
        <p>Scene not found.</p>
      </DetailScreen>
    );
  }

  const reviewing = review.status === "loading" || review.status === "done";
  // #150: Send is only sendable online, idle and non-empty; otherwise it is a
  // quiet ghost with aria-disabled (never native disabled, so it stays focusable).
  const canSend = online && !busy && !reviewing && Boolean(draft.trim());
  // #158 L1: before the first learner line, Finish stays focusable. Omit the
  // attribute once a line exists so OnlineOnly can still set it while offline.
  const noLearnerLine = !turns.some((t) => t.role === "user");
  const finishBusy = busy || reviewing;
  // #383: surface remaining conversation capacity so the learner never hits
  // an opaque server-side limit error mid-scene. Each send adds 2 messages
  // (user line + partner reply); the server validates turns.length + 1 at
  // send time, so sends left = floor((MAX + 1 - turns.length) / 2).
  const sendsLeft = Math.max(0, Math.floor((MAX_CHAT_MESSAGES + 1 - turns.length) / 2));
  const charsUsed = turns.reduce((n, t) => n + t.content.length, 0);
  const charsLeft = Math.max(0, MAX_TOTAL_CHARS - charsUsed);
  const showCapacity = sendsLeft <= 2 || charsLeft < 2000;

  async function onSend() {
    const text = draft.trim();
    if (!text || busy || reviewing || !scenario || !online) return;
    micStop.current?.();
    setDraft("");
    setBusy(true);
    setError(null);
    try {
      const result = await sendChatLine({
        text,
        turns,
        token,
        send: ({ messages, turnstileToken }) =>
          sendChat({ data: { scenarioId: scenario.id, messages, turnstileToken } }),
      });
      setTurns(result.turns);
      setDraft((current) => current || result.draft);
      setError(result.error);
      if (result.error) announce(result.error);
    } catch {
      const message = "Could not send. Try again.";
      setError(message);
      announce(message);
    } finally {
      // Turnstile tokens are single-use: reset after every chat request.
      turnstile.current?.reset();
      setBusy(false);
    }
  }

  // #131 (ADR 0017): "Finish scene" sends the transcript to reviewScene; the
  // gate, burst and daily caps are the same as for a chat turn.
  async function onFinish() {
    if (!scenario || !online || busy || reviewing) return;
    if (!turns.some((t) => t.role === "user")) return;
    micStop.current?.();
    setReview({ status: "loading" });
    const sendReview = (turnstileToken?: string) =>
      reviewScene({ data: { scenarioId: scenario.id, messages: turns, turnstileToken } });
    try {
      const first = turns.filter((t) => t.role === "user").length === 1;
      let res = await sendReview(first ? await token() : undefined);
      if (!res.ok && res.error === "challenge_required" && !first)
        res = await sendReview(await token());
      if (!res.ok) {
        setReview({ status: "error", message: chatErrorMessage(res) });
        return;
      }
      setReview({ status: "done", corrections: res.corrections });
    } catch {
      setReview({ status: "error", message: "Could not review. Try again." });
    } finally {
      // Turnstile tokens are single-use: reset after every review request.
      turnstile.current?.reset();
    }
  }

  const bookmarkId = (i: number) => `save-palavras-${i}`;

  /** The current selection's text when its anchor lies inside assistant bubble `i`, else null. */
  function selectionInBubble(i: number): string | null {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return null;
    const anchor = sel.anchorNode;
    const el = anchor
      ? anchor.nodeType === Node.ELEMENT_NODE
        ? (anchor as Element)
        : anchor.parentElement
      : null;
    const bubble = el?.closest("li[data-bubble]");
    if (!bubble || bubble.getAttribute("data-bubble") !== String(i)) return null;
    const text = sel.toString();
    return text.trim() ? text : null;
  }

  function openPanel(index: number, pt: string) {
    setChip(null);
    setPanelFor({ index, pt });
  }

  // #80 (ADR 0019): save a partner line/word with its English meaning; due today, no XP/streak.
  function saveLine(i: number, pt: string, en: string) {
    if (!scenario) return;
    saveChatWord({ pt, en, level: scenario.level });
    toast("Added to Palavras.");
    announce("Added to Palavras.");
    setPanelFor(null);
    document.getElementById(bookmarkId(i))?.focus();
  }

  function closePanel(i: number) {
    setPanelFor(null);
    document.getElementById(bookmarkId(i))?.focus();
  }

  return (
    <DetailScreen
      header={
        <DetailHeader back={{ to: "/speak", label: "Back" }}>
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            {scenario.level}
            {scenario.register ? (
              <>
                {" "}
                · <Pt>{scenario.register}</Pt>
              </>
            ) : (
              ""
            )}{" "}
            · {scenario.partner}
            {scenario.examPractice ? (
              <>
                {" "}
                · <Pt>Prática, não é o exame oficial</Pt>
              </>
            ) : (
              ""
            )}
          </p>
          <h1 className="truncate font-display text-xl font-medium">
            <Pt>{scenario.titlePt}</Pt>
          </h1>
        </DetailHeader>
      }
    >
      <div className="mb-4 overflow-hidden rounded-[var(--radius-lg)] shadow-[var(--shadow-border)]">
        <img
          src={scenario.image || sceneImageFor(scenario.setting)}
          alt=""
          className="scene aspect-[16/9] w-full object-cover"
        />
      </div>

      <p className="whitespace-pre-line rounded-[var(--radius-md)] bg-soft px-3 py-2 text-sm text-fg">
        {scenario.setting}
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {scenario.goals.map((g) => (
          <li
            key={g}
            className="rounded-full bg-surface px-3 py-1 text-xs text-muted shadow-[var(--shadow-border)]"
          >
            {g}
          </li>
        ))}
      </ul>

      <ol className="mt-6 space-y-3">
        {turns.map((t, i) => {
          const [ptLine, ...glossLines] = t.content.split("\n");
          const line = ptLine;
          const cardId = chatCardId(line);
          const saved = Boolean(savedWords[cardId]);
          return (
            <li
              key={i}
              data-bubble={i}
              data-role={t.role}
              className={cn(
                "max-w-[92%] rounded-[var(--radius-lg)] px-3 py-2 text-sm",
                t.role === "user"
                  ? "ml-auto bg-accent text-accent-fg"
                  : "bg-surface text-fg shadow-[var(--shadow-border)]",
              )}
            >
              <p className="min-w-0 whitespace-pre-wrap">
                {t.role === "user" ? (
                  <Pt>{t.content}</Pt>
                ) : (
                  <>
                    <Pt>{ptLine}</Pt>
                    {glossLines.length > 0 && (
                      <span className="block">{glossLines.join("\n")}</span>
                    )}
                  </>
                )}
              </p>
              {t.role === "assistant" && (
                <div className="flex items-center justify-between">
                  <SpeakButton text={line} layout="footer" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    id={bookmarkId(i)}
                    aria-label={saved ? `In Palavras: ${line}` : `Save to Palavras: ${line}`}
                    aria-pressed={saved || undefined}
                    title={saved ? "In Palavras" : "Save to Palavras"}
                    className={saved ? "text-success" : "text-muted hover:text-accent"}
                    onClick={(e) => {
                      // Keep the tap from clearing the selection before it is read.
                      e.stopPropagation();
                      if (saved) {
                        toast("Already in Palavras.");
                        return;
                      }
                      // Read the selection inside this click, before any state update:
                      // a selection in this bubble wins, else the whole first line.
                      openPanel(i, clampSelection(selectionInBubble(i), line));
                    }}
                  >
                    {saved ? <Check /> : <BookmarkPlus />}
                  </Button>
                </div>
              )}
              {t.role === "assistant" && panelFor?.index === i && (
                <SaveWordPanel
                  pt={panelFor.pt}
                  defaultEn={glossOf(t.content)}
                  saved={Boolean(savedWords[chatCardId(panelFor.pt)])}
                  caveat={needsGlossCaveat(panelFor.pt, line)}
                  onSave={(en) => saveLine(i, panelFor.pt, en)}
                  onClose={() => closePanel(i)}
                />
              )}
            </li>
          );
        })}
        {busy && (
          <li className="text-sm text-muted">
            <Pt>A pensar…</Pt>
          </li>
        )}
      </ol>

      {chip && panelFor?.index !== chip.index && (
        <div className="fixed z-10" style={{ top: chip.top, left: chip.left }}>
          <Button
            type="button"
            onMouseDown={(e) => e.preventDefault() /* keep the selection until the click lands */}
            onClick={() => openPanel(chip.index, chip.pt)}
          >
            <BookmarkPlus aria-hidden /> Save to Palavras
          </Button>
        </div>
      )}

      <OnlineOnly feature="conversas" dim={false}>
        <Button
          type="button"
          variant="outline"
          className="mt-4 w-full"
          // #158 L1: no learner line stays focusable (aria-disabled, like Send).
          // A press announces why and sends nothing; offline, OnlineOnly toasts.
          // With a line, busy/loading still use native disabled.
          {...(noLearnerLine ? { "aria-disabled": true } : {})}
          disabled={!noLearnerLine && finishBusy}
          onClick={(e) => {
            if (noLearnerLine) {
              e.preventDefault();
              if (online) announce("Say something first.");
              return;
            }
            void onFinish();
          }}
        >
          <Flag /> Finish scene — see my corrections
        </Button>
      </OnlineOnly>
      {review.status === "error" && (
        <p id="scene-review-error" tabIndex={-1} role="alert" className="mt-4 text-sm text-danger">
          {review.message}
        </p>
      )}
      {(review.status === "loading" || review.status === "done") && (
        <SceneReview
          loading={review.status === "loading"}
          corrections={review.status === "done" ? review.corrections : []}
          onRestart={() => {
            setTurns([
              { role: "assistant", content: `${scenario.openerPt}\n(${scenario.openerEn})` },
            ]);
            setReview({ status: "idle" });
            document.getElementById("line")?.focus();
          }}
        />
      )}

      <div ref={challengeEl} className="mt-3 empty:hidden" />
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      {!online && (
        <p className="mt-3 text-sm text-muted">
          You're offline. Your transcript stays here; replies need internet and nothing is sent
          until you're back.
        </p>
      )}

      {!reviewing && (
        <div
          className="sticky bottom-0 mt-6 bg-bg py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          style={{ bottom: keyboardOffset }}
        >
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void onSend();
            }}
          >
            <label className="sr-only" htmlFor="line">
              Your line
            </label>
            <input
              id="line"
              lang="pt-PT"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                phase === "preparing"
                  ? "Preparing speech…"
                  : phase === "ready"
                    ? "Tap the mic to speak"
                    : listening
                      ? "A ouvir…"
                      : "Write in Portuguese…"
              }
              maxLength={500}
              className="h-12 min-h-12 min-w-0 flex-1 rounded-[var(--radius-md)] border border-border bg-surface px-3 text-base text-fg outline-none ring-accent placeholder:text-subtle focus:ring-2"
            />
            <MicButton
              value={draft}
              onChange={setDraft}
              onListeningChange={setListening}
              onPhaseChange={setPhase}
              stopRef={micStop}
              disabled={busy || reviewing}
            />
            <OnlineOnly feature="conversas" placement="badge">
              <Button
                type="submit"
                size="icon-lg"
                variant={canSend ? "default" : "ghost"}
                aria-label="Send"
                aria-disabled={!canSend || undefined}
                className={cn(
                  !canSend &&
                    "bg-transparent text-subtle shadow-[var(--shadow-border)] hover:bg-transparent",
                )}
                onClick={(e) => {
                  if (online && !busy && !draft.trim()) {
                    e.preventDefault();
                    document.getElementById("line")?.focus();
                  }
                }}
              >
                <Send />
              </Button>
            </OnlineOnly>
          </form>
          {speechSupport === "unsupported" && noLearnerLine && (
            <p className="mt-2 w-full text-sm text-muted">{NO_SPEECH_NOTE}</p>
          )}
          {showCapacity && (
            <p className="mt-2 w-full text-xs text-subtle" role="status">
              {sendsLeft <= 1
                ? `About ${sendsLeft} more ${sendsLeft === 1 ? "reply" : "replies"} in this scene. Finish to see your corrections.`
                : `${sendsLeft} replies left · ${Math.ceil(charsLeft / 1000)}k characters`}
            </p>
          )}
        </div>
      )}
    </DetailScreen>
  );
}
