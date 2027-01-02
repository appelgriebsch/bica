# 0057. Conversas turn count in ChatBudget Durable Object

- **Status**: Accepted (2027-01-01; proposed in #430)
- **Date**: 2027-01-01
- **Deciders**: repository owner
- **Supersedes**: the client-cookie turn-count portion of ADR 0006 addendum; amends the session design in `src/lib/chat-gate.ts`
- **Related issues**: #430, #434

## Context

Conversas (#35) gates each turn with a Turnstile token or a signed session cookie (`bica_chat`). The cookie carries an HMAC-signed turn count (`n`), an expiry, and a hash of the client IP key. One verification covers 10 turns over 30 minutes.

The code review (main @ c6edce9, Warning #16) found that the turn count is client-side state. A caller who already holds `bica_chat` can start a new Scene with two user lines and skip Turnstile, because the first-turn inference trusts the client's user-message count. The HMAC turn count is replayable: an older cookie with a lower `n` is accepted until it expires. Parallel requests sharing one cookie can all pass while `n < 10`, because the count is read and incremented without a server-side atomic operation.

The per-IP burst (`CHAT_RATE`) and daily caps (ChatBudget Durable Object) still bound total cost, but the turn-count gate itself does not hold under replay or concurrency.

## Decision

Move the remaining-turn counter from the client HMAC cookie into the existing ChatBudget Durable Object. The server tracks turns per session server-authoritatively. A Turnstile token is required unless the server has already accepted a turn in this session. The cookie continues to carry the session identity (expiry, IP binding) but no longer carries the authoritative turn count.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Server-side count in ChatBudget DO (chosen) | Cannot be replayed or raced; one atomic operation per turn; reuses existing DO | Adds a DO round-trip per turn; DO storage grows with session count |
| Keep cookie, add server-side minimum check | Smaller change; cookie remains the primary count | Two sources of truth can diverge; replay within the minimum window still possible |
| Document accepted risk | Zero code change | Turn-count gate does not hold; reliance on burst/daily caps alone |

## Consequences

- A replayed cookie with a lower turn count is rejected because the server-side count is authoritative.
- Parallel requests with the same cookie cannot all pass: the DO increments atomically.
- Each Conversas turn reads the session before the request limits and compares-and-increments it afterward. The daily budget uses the same DO class through a separate binding.
- The HMAC cookie carries session identity (expiry, IP tag) and a replay-detecting count. The server also binds the session to its Scene. A stale count or a Scene change requires a fresh Turnstile token.
- Cookies issued before server-side state existed require one fresh Turnstile token. A valid token creates the server session; the old cookie alone is not sufficient.
- Expired and malformed session state is deleted during session operations, with full cleanup runs at most once per minute.
- Revisit if the DO becomes a latency bottleneck for Conversas turns, or if Cloudflare introduces a native rate-limiting primitive that covers per-session turn counts.

## References

- [Durable Objects](https://developers.cloudflare.com/durable-objects/)
- ADR 0006: Mistral chat backend
- Code review c6edce9, Warning #16
