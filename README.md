# AiFiesta — Streaming LLM Chat

A React Native chat screen that streams LLM responses smoothly on iOS and Android.

---

## Setup

```sh
npm start                  # Metro
npm run android            # Android
bundle exec pod install    # iOS (first time)
npm run ios                # iOS
```

---

## How It Works

### Smooth streaming — no bursting
Tokens from SSE are pushed into a plain array ref. A `setInterval` at 30 ms pops one token per tick and writes it directly into the bubble via an imperative ref (`appendToken`) — zero `setState` calls during streaming. SSE delivery speed is fully decoupled from render speed.

### No FlatList re-renders during streaming
`MessageBubble` exposes `appendToken` / `getText` via `useImperativeHandle`. The drain loop calls the ref directly — `ChatScreen` and `FlatList` never re-render mid-stream. Only the active bubble updates its own internal state.

### Zero-flicker transition
`MessageBubble` handles both streaming and finalized states as one component. Transition is a single `setMessages` call flipping `streaming: false` — same component instance, same list position, no unmount/remount, no flicker.

### Blinking cursor
`Animated.Text` nested **inside** the message `Text` as an inline child — the only way to place it at the true end of wrapped text. Driven by `useNativeDriver: true`.

### Stop button
Synchronously: cancels SSE → clears interval → flushes token queue into bubble → finalizes message. No async path can deliver tokens after cancellation.

### Auto-scroll
Tracks `isAtBottomRef` via `onScroll`. Only scrolls when user is near the bottom. Force-scrolls on new message send. Never scrolls per-token — only once when the full response is done.

## Follow-up: Second message during streaming

If the user sends a new message while the AI is still replying, the app instantly cuts off the old reply — telling the server to stop, switching off the internal typewriter, saving any words that were waiting to be printed, and locking whatever the AI managed to say into a normal chat bubble that stays visible on screen — then immediately starts streaming the fresh reply. In this project all of that cleanup happens in one uninterrupted step, so there is never a moment where the old stream and the new one are both running, words from the old reply cannot bleed into the new bubble, and the user sees a clean handoff with the partial answer preserved above and the new response starting right below it. 

A better alternative to cutting the stream off would be to introduce a message queue — instead of interrupting the AI, the second message silently waits in line, the AI finishes its current answer fully, and only then picks up the next question, which means every message gets a complete thoughtful reply rather than a truncated one, and the experience feels less abrupt and more like talking to someone who politely finishes their sentence before responding to the next thing you said.

---

## Real Backend

```ts
connectSSE('https://your-api.com')
```

Expected: `POST /chat/stream` → `text/event-stream` with `data: {"token":"..."}` lines ending with `data: [DONE]`.
