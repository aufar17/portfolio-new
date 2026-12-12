import type { BotDialogPage } from './botDialog';

/**
 * When the mini Abot (MiniBot.vue) shows a chat bubble. Times are seconds
 * spent outside the hero with nothing else going on: the first bubble after
 * 5 s, then one every 15–22 s, each up for 6 s, at most 15 per browser
 * session. Closing one with its X ends them for the session.
 */
export const BUBBLE = {
    firstAfter: 5,
    every: [15, 22] as const,
    showFor: 6,
    perSession: 15,
};

export type BubbleState = {
    /** Bubbles shown so far this session. */
    shown: number;
    /** The visitor closed one: no more this session. */
    dismissed: boolean;
    /** Lines already said this session, so tips aren't repeated. */
    said: string[];
};

// Versioned: a stored state from an older schedule starts over.
const STORAGE_KEY = 'portfolio:abot-bubble:v2';

export const freshBubbleState = (): BubbleState => ({
    shown: 0,
    dismissed: false,
    said: [],
});

let memory: BubbleState = freshBubbleState();

const isState = (value: unknown): value is BubbleState =>
    !!value &&
    typeof (value as BubbleState).shown === 'number' &&
    typeof (value as BubbleState).dismissed === 'boolean' &&
    Array.isArray((value as BubbleState).said);

/** This session's state (kept in memory when storage is unavailable). */
export function loadBubbleState(): BubbleState {
    try {
        const stored = JSON.parse(
            sessionStorage.getItem(STORAGE_KEY) ?? 'null',
        );

        if (isState(stored)) {
            memory = stored;
        }
    } catch {
        // Private mode or corrupt: keep the in-memory state.
    }

    return { ...memory, said: [...memory.said] };
}

export function saveBubbleState(state: BubbleState) {
    memory = { ...state, said: [...state.said] };

    try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
        // Kept for the life of the page only.
    }
}

/** Whether another bubble may still come this session. */
export const bubblesLeft = (state: BubbleState) =>
    !state.dismissed && state.shown < BUBBLE.perSession;

/** Seconds (outside the hero, undisturbed) before the next bubble. */
export const bubbleDelay = (shown: number, random = Math.random) =>
    shown === 0
        ? BUBBLE.firstAfter
        : BUBBLE.every[0] + random() * (BUBBLE.every[1] - BUBBLE.every[0]);

/**
 * Lines the bubble takes turns with: the dialog's own pages, minus the one
 * pointing at the projects (that direction only holds in the hero).
 */
export const bubbleLines = (pages: BotDialogPage[]) =>
    pages.filter((page) => page.gesture !== 'point').map((page) => page.text);

/**
 * Tips for the part of the page in view (keys are section ids, plus `end`
 * for the bottom of the page), so Abot comments on what the visitor is
 * looking at instead of repeating its introduction.
 */
export const SECTION_TIPS: Record<string, string[]> = {
    about: [
        'Pick a job or school on the list to read the whole story.',
        'Switch between Work and Education to see the other half.',
        'Those numbers up there keep growing. I check them daily!',
    ],
    project: [
        'Flip through the projects with the arrows, or drag the cards.',
        'Open a project for screenshots and the full write-up.',
        'Peek at the Skills tabs below: hard and soft, both tested.',
    ],
    achievement: [
        'Every certificate here was earned the hard way. Take a look!',
        'Open one to see the certificate up close.',
    ],
    end: [
        "That's everything! Want to say hi? The chat button is right below me.",
    ],
};

/**
 * The next line for the bubble: an unsaid tip for `section` first (after
 * the greeting on the first one, unless the hero robot already greeted),
 * then an unsaid introduction line, and once everything has been said, the
 * lines again in turn.
 */
export function nextBubbleLine(
    state: BubbleState,
    section: string | null,
    intro: string[],
    greeted = false,
): string | undefined {
    const tips = (section && SECTION_TIPS[section]) || [];
    // The very first bubble is still the greeting.
    const order =
        state.shown === 0 && !greeted
            ? [...intro.slice(0, 1), ...tips, ...intro.slice(1)]
            : [...tips, ...intro];
    const fresh = order.find((line) => !state.said.includes(line));

    if (fresh) {
        return fresh;
    }

    const pool = tips.length ? tips : intro;

    return pool[state.shown % pool.length];
}
