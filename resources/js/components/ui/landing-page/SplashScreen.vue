<script setup lang="ts">
import { onMounted, ref } from 'vue';
import AbotFigure from '@/components/site/AbotFigure.vue';
import { A_VIEWBOX } from '@/components/site/abotShape';
import { shouldShowSplash, useSplash } from '@/composables/useSplash';
import { random } from '@/motion/canvas';
import { gsap } from '@/motion/gsap';
import type { LandingKind } from '@/motion/intro';
import {
    abandonSplash,
    endSplash,
    expectSplash,
    introLanding,
    isIntroReady,
    registerSplash,
} from '@/motion/intro';
import { getLenis, landOnHash } from '@/motion/lenis';
import { useMotion } from '@/motion/useMotion';
import { HERO_NAME } from '@/script/landingPage/hero';

/**
 * First visit of the session: deep space, the portfolio's A as a
 * constellation, and Abot flying out of it to its place.
 *
 * The page opens on a starry night (the dark theme's tokens, whatever the
 * page theme), its three layers of stars drifting towards the viewer. A few
 * stars light up and join into the capital A of the logo, with the owner's
 * name and "Portfolio" under it. Then Abot comes out of the A on its jets
 * and flies, in one curving flight, straight to where it lives on the page,
 * while space fades away around it: the hero robot, the mini Abot in the
 * corner when the page opened on a `/#section`, or nowhere on pages without
 * Abot, where it leaves the screen. On landing, the robot there takes over
 * in the same frame.
 *
 * One timeline with the hero (motion/intro.ts): the hero's intro is nested
 * at `reveal`. Before take-off it waits, briefly, for the fonts and the hero
 * intro, so the landing spot is final. Scrolling is locked and the rest of
 * the page is inert meanwhile; a `/#section` is landed on under cover. No
 * sound (browsers block it before a gesture). Not shown again in the
 * session or with reduced motion (useSplash.ts).
 */
const { finishSplash } = useSplash();
const isVisible = ref(shouldShowSplash());

const root = ref<HTMLElement | null>(null);
const space = ref<HTMLElement | null>(null);
const layers = ref<SVGSVGElement[]>([]);
const constellation = ref<SVGSVGElement | null>(null);
const marks = ref<SVGGElement[]>([]);
const lines = ref<SVGLineElement[]>([]);
const words = ref<HTMLElement[]>([]);
const caption = ref<HTMLElement | null>(null);
const flyer = ref<HTMLElement | null>(null);
const figure = ref<InstanceType<typeof AbotFigure> | null>(null);

if (isVisible.value) {
    expectSplash();
}

/** After this, the page is let through whatever happened. */
const WATCHDOG_MS = 6000;
/**
 * Longest Abot waits before taking off, in s: for the fonts and the hero (so
 * the landing spot is final) and for a few smooth frames (the page mounting
 * keeps the main thread busy at first; a flight then would stutter).
 */
const READY_WAIT = 0.6;
const SMOOTH_FRAMES = 3;
/** A frame this long (ms) or shorter counts as smooth. */
const SMOOTH_FRAME_MS = 40;
/**
 * The splash's timing, in s: the constellation and the name, Abot coming
 * out of the A, then the flight; space fades over its last stretch and the
 * hero starts coming in right after.
 */
const EMERGE = 1.5;
const TAKE_OFF = 1.75;
const FLIGHT = 1.3;
const FADE = 0.6;
const LANDING = TAKE_OFF + FLIGHT;
const EXIT = LANDING - FADE - 0.1;

const [, , VIEW_WIDTH, VIEW_HEIGHT] = A_VIEWBOX.split(' ').map(Number);

/** Far, middle and near stars: how many, how big (px), how bright, drift. */
const STAR_LAYERS = [
    { count: 80, size: [0.5, 1], alpha: [0.3, 0.6], drift: [1.06, -4] },
    { count: 45, size: [0.8, 1.4], alpha: [0.5, 0.85], drift: [1.12, -10] },
    { count: 18, size: [1.2, 2], alpha: [0.7, 1], drift: [1.2, -18] },
] as const;

// The same sky every time (seeded); a few stars tinted with the brand.
const next = random(21);
const between = ([low, high]: readonly [number, number]) =>
    low + (high - low) * next();
const stars = STAR_LAYERS.map((layer) =>
    Array.from({ length: layer.count }, () => {
        const tint = next();

        return {
            x: `${(next() * 100).toFixed(2)}%`,
            y: `${(next() * 100).toFixed(2)}%`,
            r: between(layer.size).toFixed(2),
            opacity: between(layer.alpha).toFixed(2),
            tone:
                tint < 0.06
                    ? 'fill-brand-red'
                    : tint < 0.18
                      ? 'fill-primary-strong'
                      : 'fill-foreground',
        };
    }),
);

/**
 * The capital A of the logo as a constellation (viewBox 0–100): its stars,
 * the apex (index 2) red like Abot's antenna, and the lines joining them,
 * with the crossbar between the legs.
 */
const A_STARS = [
    [8, 96],
    [29, 50],
    [50, 4],
    [71, 50],
    [92, 96],
    [23.5, 62],
    [76.5, 62],
] as const;
const A_APEX = 2;
const A_LINES = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [5, 6],
] as const;

const nameWords = HERO_NAME.split(' ');

let started = false;
let finished = false;
let landedOn: LandingKind | null = null;
let watchdog: ReturnType<typeof setTimeout> | undefined;
let stopJets: (() => void) | undefined;

/** Everything next to the splash is out of reach (focus, clicks) under it. */
const setInert = (inert: boolean) => {
    const el = root.value;

    Array.from(el?.parentElement?.children ?? [])
        .filter((sibling) => sibling !== el)
        .forEach((sibling) => {
            (sibling as HTMLElement).inert = inert;
        });
};

const done = () => {
    if (finished) {
        return;
    }

    finished = true;
    clearTimeout(watchdog);
    stopJets?.();
    // Back to what smooth scrolling needs (motion/lenis.ts).
    gsap.ticker.lagSmoothing(getLenis() ? 0 : 500, 33);
    setInert(false);
    isVisible.value = false;
    document.documentElement.style.overflow = '';
    getLenis()?.start();
    // Already landed under cover; this also covers a splash cut short.
    landOnHash();
    finishSplash();
    endSplash(landedOn);
};

onMounted(() => {
    if (!isVisible.value) {
        finishSplash();
        endSplash();
    }
});

useMotion(root, ({ reduce }) => {
    if (finished) {
        return;
    }

    // Reduced motion switched on, or a breakpoint crossed, mid-splash: the
    // page is simply let through.
    if (started || reduce) {
        done();

        return;
    }

    started = true;
    document.documentElement.style.overflow = 'hidden';
    getLenis()?.stop();
    setInert(true);
    // Long frames while the page loads slow the splash down instead of
    // skipping ahead (Lenis turns this off; nothing scrolls meanwhile).
    gsap.ticker.lagSmoothing(500, 33);

    const parts = figure.value!;
    const width = root.value!.clientWidth;
    const height = root.value!.clientHeight;

    /* Space: the stars come out and drift towards the viewer */

    // Faded in, so a light page doesn't flash to night.
    gsap.from(space.value, { opacity: 0, duration: 0.25 });
    gsap.from(layers.value, { opacity: 0, duration: 0.3, delay: 0.1 });
    layers.value.forEach((layer, i) => {
        const [scale, y] = STAR_LAYERS[i].drift;

        // Runs on while the timeline waits; a steady drift, like the idle loops.
        gsap.to(layer, {
            scale,
            y,
            transformOrigin: '50% 50%',
            duration: LANDING + 0.6,
            ease: 'none',
        });
    });

    gsap.set(lines.value, {
        strokeDasharray: (_i: number, line: SVGLineElement) =>
            line.getTotalLength(),
        strokeDashoffset: (_i: number, line: SVGLineElement) =>
            line.getTotalLength(),
    });

    /* Abot, on its jets */

    const jets = gsap.to(Array.from(parts.jets?.children ?? []), {
        scaleY: 1.3,
        transformOrigin: '50% 0%',
        duration: 0.07,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        stagger: 0.035,
    });
    stopJets = () => jets.kill();
    // No floor in space: the shadow only shows on landing.
    gsap.set(parts.shadow, { opacity: 0 });

    // It comes out of the A, about as wide as the constellation, and lands
    // where it lives (measured every frame, so late layout shifts are
    // followed); without a landing spot it leaves the screen top-right.
    let landing: ReturnType<typeof introLanding> = null;
    let drawnWidth = 0;
    let start = { x: width / 2, y: height / 2, width: 0 };

    const target = () => {
        if (landing) {
            const box = landing.figure.getBoundingClientRect();

            return {
                x: box.left + box.width / 2,
                y: box.top + box.height / 2,
                width: box.width,
            };
        }

        return {
            x: width + start.width,
            y: -start.width * 0.4,
            width: start.width * 0.6,
        };
    };

    /** Draws Abot centred on (x, y), `shown` px wide. */
    const place = (x: number, y: number, shown: number, rotation = 0) => {
        gsap.set(flyer.value, {
            x: x - drawnWidth / 2,
            y: y - (drawnWidth * VIEW_HEIGHT) / VIEW_WIDTH / 2,
            scale: shown / drawnWidth,
            rotation,
        });
    };

    const emerge = () => {
        landing = introLanding();
        landedOn = landing?.kind ?? null;

        const box = constellation.value!.getBoundingClientRect();
        start = {
            x: box.left + box.width / 2,
            y: box.top + box.height * 0.55,
            width: box.width * 0.75,
        };
        // Drawn at its largest so it only ever shrinks and stays sharp.
        drawnWidth = Math.max(start.width, target().width);
        gsap.set(flyer.value, {
            width: drawnWidth,
            transformOrigin: '50% 50%',
        });
    };

    const appearance = { progress: 0 };
    const drawAppearance = () => {
        const e = appearance.progress;

        place(start.x, start.y, start.width * (0.5 + 0.5 * e));
        gsap.set(flyer.value, { autoAlpha: e });
    };

    const flight = { progress: 0 };
    const drawFlight = () => {
        const k = flight.progress;
        const to = target();
        // One curve rising above both ends (quadratic Bézier).
        const control = {
            x: gsap.utils.interpolate(start.x, to.x, 0.5),
            y: Math.min(start.y, to.y) - height * 0.12,
        };
        const u = 1 - k;
        const bob = 5 * Math.sin(k * Math.PI * 3) * u;
        const x = u * u * start.x + 2 * u * k * control.x + k * k * to.x;
        const y = u * u * start.y + 2 * u * k * control.y + k * k * to.y + bob;
        // Leans the way it flies, level again to land.
        const lean =
            10 * Math.sign(to.x - start.x || 1) * Math.sin(Math.PI * k);
        // The jets cut out and the shadow appears in the last stretch.
        const touchdown = gsap.utils.clamp(0, 1, (k - 0.85) / 0.15);

        place(x, y, gsap.utils.interpolate(start.width, to.width, k), lean);
        gsap.set(parts.jets, { opacity: landing ? 1 - touchdown : 1 });
        gsap.set(parts.shadow, { opacity: landing ? touchdown : 0 });
    };

    /* Waiting (briefly) for the page before taking off */

    let fontsReady = false;
    document.fonts?.ready.then(() => {
        fontsReady = true;
    });

    let waiting: (() => void) | undefined;
    const waitForPage = () => {
        const since = performance.now();
        let smooth = 0;
        const check = (_time: number, deltaTime: number) => {
            smooth = deltaTime <= SMOOTH_FRAME_MS ? smooth + 1 : 0;

            if (
                (fontsReady && isIntroReady() && smooth >= SMOOTH_FRAMES) ||
                performance.now() - since > READY_WAIT * 1000
            ) {
                gsap.ticker.remove(check);
                waiting = undefined;
                timeline.resume();
            }
        };

        waiting = () => gsap.ticker.remove(check);
        gsap.ticker.add(check);
    };

    const timeline = gsap.timeline();

    timeline
        // The A lights up star by star, then its lines are drawn.
        .fromTo(
            marks.value,
            { scale: 0, opacity: 0, transformOrigin: '50% 50%' },
            { scale: 1, opacity: 1, duration: 0.35, stagger: 0.06 },
            0.3,
        )
        .to(
            lines.value,
            { strokeDashoffset: 0, duration: 0.35, stagger: 0.08 },
            0.55,
        )
        // The name rises word by word, "Portfolio" under it.
        .from(words.value, { yPercent: 110, duration: 0.6, stagger: 0.08 }, 0.8)
        .from(caption.value, { opacity: 0, y: 8, duration: 0.5 }, 1.1)
        // A `/#section` is landed on while the page is still covered, so the
        // landing spot is known before Abot appears.
        .call(() => landOnHash({ force: true }), [], EMERGE - 0.1)
        // Abot comes out of the A, which dims behind it.
        .call(emerge, [], EMERGE)
        .to(
            appearance,
            {
                progress: 1,
                duration: TAKE_OFF - EMERGE,
                onUpdate: drawAppearance,
            },
            EMERGE,
        )
        .to(constellation.value, { opacity: 0.3, duration: 0.4 }, EMERGE)
        .addPause(TAKE_OFF - 0.01, waitForPage)
        // From a hover to a landing: the same curve as Abot's flights between
        // the hero and the corner (Decision #5).
        .to(
            flight,
            {
                progress: 1,
                duration: FLIGHT,
                ease: 'power2.inOut',
                onUpdate: drawFlight,
            },
            TAKE_OFF,
        )
        // Space, the A and the name fade around Abot as it closes in.
        .addLabel('exit', EXIT)
        .to(space.value, { opacity: 0, duration: FADE }, 'exit')
        .addLabel('reveal', EXIT + 0.1)
        .addLabel('done', LANDING)
        .call(done, [], 'done');

    registerSplash(timeline);

    // Something went wrong: the page must not stay covered.
    watchdog = setTimeout(() => {
        abandonSplash();
        timeline.kill();
        done();
    }, WATCHDOG_MS);

    return () => {
        clearTimeout(watchdog);
        waiting?.();

        if (!finished) {
            // Reverted mid-splash: the hero's intro must not go with it.
            abandonSplash();
        }
    };
});
</script>

<template>
    <div
        v-if="isVisible"
        ref="root"
        class="fixed inset-0 z-[9999] overflow-hidden"
        role="status"
        aria-label="Loading portfolio"
    >
        <!-- Space: always the dark theme's tokens, whatever the page theme -->
        <div ref="space" class="dark absolute inset-0 bg-background">
            <div
                class="pointer-events-none absolute top-1/4 left-1/4 size-[28rem] -translate-1/2 rounded-full bg-primary/25 blur-[110px]"
                aria-hidden="true"
            />
            <div
                class="pointer-events-none absolute right-1/4 bottom-1/4 size-[24rem] translate-1/2 rounded-full bg-brand-red/15 blur-[110px]"
                aria-hidden="true"
            />
            <svg
                v-for="(layer, i) in stars"
                :key="i"
                ref="layers"
                class="absolute inset-0 size-full"
                aria-hidden="true"
            >
                <circle
                    v-for="(star, j) in layer"
                    :key="j"
                    :cx="star.x"
                    :cy="star.y"
                    :r="star.r"
                    :opacity="star.opacity"
                    :class="star.tone"
                />
            </svg>

            <!-- The portfolio's A as a constellation, and whose it is -->
            <div
                class="absolute inset-0 flex flex-col items-center justify-center px-6"
                aria-hidden="true"
            >
                <svg
                    ref="constellation"
                    viewBox="-6 -6 112 112"
                    class="size-36 overflow-visible sm:size-44 md:size-56"
                >
                    <line
                        v-for="([from, to], i) in A_LINES"
                        :key="`line-${i}`"
                        ref="lines"
                        :x1="A_STARS[from][0]"
                        :y1="A_STARS[from][1]"
                        :x2="A_STARS[to][0]"
                        :y2="A_STARS[to][1]"
                        stroke-width="0.9"
                        stroke-linecap="round"
                        stroke-opacity="0.7"
                        class="stroke-primary-strong"
                    />
                    <g
                        v-for="([x, y], i) in A_STARS"
                        :key="`star-${i}`"
                        ref="marks"
                    >
                        <circle
                            :cx="x"
                            :cy="y"
                            r="5"
                            opacity="0.25"
                            class="fill-primary-strong"
                        />
                        <circle
                            :cx="x"
                            :cy="y"
                            :r="i === A_APEX ? 2.4 : 1.8"
                            :class="
                                i === A_APEX
                                    ? 'fill-brand-red'
                                    : 'fill-foreground'
                            "
                        />
                    </g>
                </svg>

                <p
                    class="mt-8 flex flex-wrap justify-center gap-x-[0.28em] text-center text-2xl leading-tight font-bold text-foreground sm:text-3xl md:text-4xl"
                >
                    <span
                        v-for="word in nameWords"
                        :key="word"
                        class="inline-block overflow-clip pb-[0.08em]"
                    >
                        <span ref="words" class="inline-block">{{ word }}</span>
                    </span>
                </p>
                <p
                    ref="caption"
                    class="mt-3 text-xs font-semibold tracking-[0.35em] text-primary-strong uppercase sm:text-sm"
                >
                    Portfolio
                </p>
            </div>
        </div>

        <!-- Abot, in the page's own theme so it matches the robot it lands on -->
        <div
            ref="flyer"
            class="invisible absolute top-0 left-0 will-change-transform"
            aria-hidden="true"
        >
            <AbotFigure
                ref="figure"
                jet
                class="block h-auto w-full drop-shadow-[0_14px_24px_color-mix(in_oklab,var(--primary)_22%,transparent)]"
            />
        </div>
    </div>
</template>
