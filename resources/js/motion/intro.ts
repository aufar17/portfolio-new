/**
 * Joins the splash and the hero into one continuous timeline.
 *
 * The splash (layout) and the hero (page) mount independently and the hero
 * only builds its timeline once fonts are ready, so either side can arrive
 * first. The hero timeline is nested into the splash timeline at its
 * `reveal` label (or wherever the playhead is), so there is no gap between
 * the splash closing and the hero coming in. Without a splash the hero
 * simply plays on its own.
 *
 * The splash's Abot flies to where Abot lives once the page shows: the hero
 * robot, or the mini Abot in the corner when the page opens further down.
 * Both register a landing here; the one it lands on takes over in the same
 * frame (`arrive(true)`), the other just stops waiting (`arrive(false)`).
 */
let splashExpected = false;
let splashTimeline: gsap.core.Timeline | null = null;
let pendingHero: gsap.core.Timeline | null = null;
let attachedHero: gsap.core.Timeline | null = null;

export type LandingKind = 'hero' | 'corner';

export type Landing = {
    /** The drawing Abot lands on (its box is the destination). */
    figure: () => Element | null | undefined;
    /** Abot lives there right now. */
    active: () => boolean;
    /** The splash is over; `seen` when its Abot landed here. */
    arrive: (seen: boolean) => void;
};

const landings: Partial<Record<LandingKind, Landing>> = {};

/** Called synchronously from the splash's setup when it is going to play. */
export function expectSplash() {
    splashExpected = true;
}

/** A splash is playing (or about to), so its Abot will hand over. */
export const isSplashExpected = () => splashExpected;

/**
 * The splash still hides the whole page: it has not reached its `exit`
 * label yet. Scroll effects triggered now (landing on `/#section`) should
 * jump to their end state instead of animating unseen.
 */
export function isIntroCovering() {
    if (!splashExpected) {
        return false;
    }

    const exit = splashTimeline?.labels.exit;

    return (
        !splashTimeline || exit === undefined || splashTimeline.time() < exit
    );
}

function attachHero() {
    const splash = splashTimeline;
    const hero = pendingHero;

    if (!hero) {
        return;
    }

    pendingHero = null;

    if (!splash || splash.progress() === 1) {
        hero.play();

        return;
    }

    const reveal = splash.labels.reveal ?? splash.duration();
    splash.add(hero.paused(false), Math.max(reveal, splash.time()));
    attachedHero = hero;
}

export function registerSplash(timeline: gsap.core.Timeline) {
    splashTimeline = timeline;

    if (pendingHero) {
        attachHero();
    }
}

/** Abot's landing at `kind`, until the returned function removes it. */
export function setIntroLanding(kind: LandingKind, landing: Landing) {
    landings[kind] = landing;

    return () => {
        if (landings[kind] === landing) {
            delete landings[kind];
        }
    };
}

/**
 * Where the splash's Abot should fly: the corner when the mini Abot lives
 * there (the page opened on a section), else the hero robot if it is on
 * screen; null when neither (pages without Abot).
 */
export function introLanding(): { kind: LandingKind; figure: Element } | null {
    const corner = landings.corner;
    const cornerFigure = corner?.active() && corner.figure();

    if (cornerFigure) {
        return { kind: 'corner', figure: cornerFigure };
    }

    const hero = landings.hero;
    const heroFigure = hero?.active() && hero.figure();

    if (heroFigure) {
        const { top, bottom } = heroFigure.getBoundingClientRect();

        if (bottom > 0 && top < window.innerHeight) {
            return { kind: 'hero', figure: heroFigure };
        }
    }

    return null;
}

/** Fonts aside, everything the splash waits for has arrived. */
export const isIntroReady = () =>
    !landings.hero || !!pendingHero || !!attachedHero;

/**
 * The splash stopped before its end (its context is being reverted): the
 * hero must not be reverted with it, so it jumps to its end and leaves.
 */
export function abandonSplash() {
    const hero = attachedHero;

    if (hero && splashTimeline && hero.parent === splashTimeline) {
        hero.progress(1);
        splashTimeline.remove(hero);
    }
}

/** The splash has fully finished (or was skipped); Abot landed on `landedOn`. */
export function endSplash(landedOn: LandingKind | null = null) {
    const handedOver = splashExpected;

    splashExpected = false;
    splashTimeline = null;
    attachedHero = null;

    if (handedOver) {
        (Object.keys(landings) as LandingKind[]).forEach((kind) =>
            landings[kind]?.arrive(kind === landedOn),
        );
    }

    if (pendingHero) {
        attachHero();
    }
}

/** Hands over a paused hero timeline; it plays right after the splash. */
export function playHeroIntro(timeline: gsap.core.Timeline) {
    pendingHero = timeline.pause();

    if (!splashExpected || splashTimeline) {
        attachHero();
    }
}

/** The hero unmounted before its timeline was attached. */
export function discardHeroIntro(timeline: gsap.core.Timeline) {
    if (pendingHero === timeline) {
        pendingHero = null;
    }
}
