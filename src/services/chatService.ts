/**
 * chatService — SSE streaming layer
 *
 * ─── Swapping mock → real SSE endpoint ───────────────────────────────────────
 *
 * In connectSSE(), pass your API base URL:
 *   const sse = connectSSE('https://your-api.com');
 *
 * When baseUrl is provided, sendMessage uses a real fetch stream:
 *
 *   POST /chat/stream
 *   Body:    { "message": "..." }
 *   Accept:  text/event-stream
 *
 *   Server response format (one event per token):
 *     data: {"token":"Hello"}\n\n
 *     data: {"token":" world"}\n\n
 *     data: [DONE]\n\n
 *
 * Cancellation is handled via AbortController — no stale callbacks after stop.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type CancelStream = () => void;

export type SSEConnection = {
  /** Close the session. Call on component unmount. */
  disconnect: () => void;
  /**
   * Stream a bot reply for `message`.
   * `onToken` is called for each token — push to a queue, don't setState directly.
   * `onDone`  is called once when the stream ends cleanly.
   * Returns a cancel fn — call it to abort (stop button / new message).
   */
  sendMessage: (
    message: string,
    onToken: (token: string) => void,
    onDone: () => void,
  ) => CancelStream;
};

// ─── Real SSE via fetch (ReadableStream) ─────────────────────────────────────

async function _fetchStream(
  baseUrl: string,
  message: string,
  onToken: (t: string) => void,
  onDone: () => void,
  signal: AbortSignal,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ message }),
      signal,
    });
  } catch {
    return; // aborted or network error — caller already cleaned up
  }

  // React Native's TS lib omits Web Stream / TextDecoder types — cast to any
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const reader = (res as any).body.getReader();
  const decoder = new (globalThis as any).TextDecoder() as {
    decode: (v: Uint8Array, opts?: { stream: boolean }) => string;
  };
  /* eslint-enable @typescript-eslint/no-explicit-any */
  let buffer = '';

  while (true) {
    let chunk: { done: boolean; value: Uint8Array };
    try {
      chunk = await reader.read();
    } catch {
      break; // AbortError — stop cleanly
    }

    if (chunk.done) break;

    // Accumulate in buffer so partial SSE lines are handled correctly
    buffer += decoder.decode(chunk.value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? ''; // keep trailing incomplete line

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const payload = line.slice(6).trim();
      if (payload === '[DONE]') {
        onDone();
        return;
      }
      try {
        const { token } = JSON.parse(payload) as { token: string };
        onToken(token);
      } catch {
        // malformed event — skip
      }
    }
  }

  onDone();
}

// ─── Mock (development / no backend) ─────────────────────────────────────────

const BOT_REPLIES = [
  "That's a fascinating question and I'm really glad you brought it up! There are multiple layers to consider here. First, we need to understand the context and what outcome you're looking for. Once we have that clarity, we can explore the best possible strategies and solutions tailored specifically to your situation. I'm here every step of the way to guide you through this process and make sure you get the most accurate and helpful information possible.",

  "I completely understand what you're saying, and I want you to know that your thoughts are valid and well-reasoned. Let me break this down for you in a clear and structured way. The core of the matter involves several key factors that interact with each other in interesting ways. By examining each one carefully, we can build a comprehensive picture and arrive at a solution that truly works for you. Don't hesitate to ask follow-up questions — the more specific you are, the better I can tailor my response.",

  "Great observation! This is actually a topic with a lot of depth, and I think you'll find the answer both surprising and enlightening. To start, let's look at the foundational principles that govern this area. From there, we can zoom into the specific details that are most relevant to your case. Keep in mind that real-world applications often involve nuance, so I'll make sure to highlight any important edge cases or exceptions that could affect your understanding or decision-making.",

  "Absolutely, I'm here to help and I take your question very seriously! Let me walk you through a thorough explanation. The topic you've raised touches on several interconnected concepts, each of which plays an important role in the bigger picture. I'll do my best to explain each component clearly, show how they relate to one another, and ultimately tie it all together into actionable insights you can use right away. Feel free to steer the conversation in any direction that's most useful for you.",

  "Thanks so much for bringing this up — it's a topic that deserves a thoughtful and detailed response! There are a few important things to keep in mind as we dive in. Context matters enormously here, so I'll try to address both the general principles and the specific nuances that apply to your situation. I'll also flag any common misconceptions that people often run into, so you can avoid potential pitfalls. By the end of this, you should have a solid foundation and a clear path forward.",

  "What a thoughtful message! I can tell you've been thinking about this carefully, and I want to match that energy with a well-considered response. Let's start from the ground up. The issue at hand has both a theoretical side and a very practical side, and it's important not to conflate the two. I'll address both angles and show you where they converge. I'll also share some examples that might help make the abstract ideas more concrete and easier to apply in real-life scenarios.",

  "I love this kind of inquiry — it's exactly the type of question that leads to genuine understanding and growth! Let me offer you a comprehensive perspective. There are at least three distinct ways to look at this, and each one reveals something different and valuable. Rather than giving you just one answer, I think it's worth exploring all the angles so you can form your own well-informed view. I'll lay it out as clearly as I can and be upfront about any areas of uncertainty or ongoing debate in the field.",
];

function _mockStream(
  _message: string,
  onToken: (t: string) => void,
  onDone: () => void,
): CancelStream {
  let cancelled = false;
  const reply = BOT_REPLIES[Math.floor(Math.random() * BOT_REPLIES.length)];
  // Simulate realistic burst: deliver 1–3 tokens per tick (like a real network chunk)
  const tokens = reply.split(' ').map((w, i) => (i === 0 ? w : ' ' + w));
  let index = 0;

  const startTimer = setTimeout(function tick() {
    if (cancelled) return;
    if (index >= tokens.length) {
      onDone();
      return;
    }
    // Burst 1-2 tokens at once — the drain queue in ChatScreen smooths this out
    const burst = 1 + Math.floor(Math.random() * 2);
    for (let b = 0; b < burst && index < tokens.length; b++) {
      onToken(tokens[index++]);
    }
    setTimeout(tick, 30 + Math.random() * 50);
  }, 350);

  return () => {
    cancelled = true;
    clearTimeout(startTimer);
  };
}

// ─── Public factory ───────────────────────────────────────────────────────────

/**
 * @param baseUrl  Optional API base URL. When provided, uses real fetch SSE.
 *                 When omitted, falls back to the built-in mock.
 */
export function connectSSE(baseUrl?: string): SSEConnection {
  let connected = true;

  return {
    disconnect() {
      connected = false;
    },

    sendMessage(message, onToken, onDone) {
      if (!connected) return () => {};

      if (baseUrl) {
        const controller = new AbortController();
        _fetchStream(baseUrl, message, onToken, onDone, controller.signal);
        return () => controller.abort();
      }

      return _mockStream(message, onToken, onDone);
    },
  };
}
