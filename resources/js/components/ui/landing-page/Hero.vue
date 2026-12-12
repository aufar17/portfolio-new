<script lang="ts">
// Module scope outlives the component, so coming back to the landing page
// through an in-site link doesn't greet again; a reload does. Only ever set
// in the browser.
let greetedThisLoad = false;
</script>

<script setup lang="ts">
import { ArrowRight, ChevronDown, Medal } from 'lucide-vue-next';
import {
    computed,
    inject,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    watch,
} from 'vue';
import BotDialog from '@/components/site/BotDialog.vue';
import HeroBot from '@/components/site/HeroBot.vue';
import { gsap, releaseTransforms, ScrollTrigger } from '@/motion/gsap';
import {
    discardHeroIntro,
    isSplashExpected,
    playHeroIntro,
    setIntroLanding,
} from '@/motion/intro';
import { splitLines, whenFontsReady } from '@/motion/split';
import { useMotion } from '@/motion/useMotion';
import { ABOT_STATE } from '@/script/landingPage/abotState';
import { botClickHandler } from '@/script/landingPage/botClicks';
import { BOT_REACTION, buildDialogPages } from '@/script/landingPage/botDialog';
import { HERO_NAME, UserHeroScript } from '@/script/landingPage/hero';
import { useLocalHour } from '@/script/landingPage/localHour';

const props = defineProps<{
    personal: any;
    lastRole?: string | null;
}>();

const { roles } = UserHeroScript(props.personal);

// Opens with a greeting for the visitor's local hour, read when opening.
const { hour, read: readHour } = useLocalHour();
const dialogPages = computed(() =>
    buildDialogPages(HERO_NAME, props.personal, props.lastRole, hour.value),
);
const dialogOpen = ref(false);
const dialog = ref<InstanceType<typeof BotDialog> | null>(null);

// The mini Abot keeps quiet while this dialog is open.
const abot = inject(ABOT_STATE, null);
watch(dialogOpen, (open) => {
    if (abot) {
        abot.heroDialogOpen = open;
        abot.heroGreeted ||= open;
    }
});

// Abot flies to the corner as the hero scrolls away (MiniBot.vue): the hero
// robot hides and its dialog closes meanwhile, and it hops on its return.
const away = computed(() => !!abot?.heroAway);
watch(away, (gone, was) => {
    if (gone) {
        dialog.value?.close();
    } else if (was) {
        bot.value?.gesture('hop');
    }
});

// The splash's Abot lands on the hero robot, which then takes over.
let removeLanding: (() => void) | undefined;
onMounted(() => {
    removeLanding = setIntroLanding('hero', {
        figure: () => botWrap.value?.querySelector('svg'),
        active: () => !away.value,
        arrive: (seen) => bot.value?.arrive(seen),
    });
});
onBeforeUnmount(() => removeLanding?.());

/** Opens the dialog on its first page, with a fresh local hour. */
const startDialog = () => {
    readHour();
    nextTick(() => dialog.value?.advance());
};

const onBotClick = botClickHandler({
    isOpen: () => dialogOpen.value,
    advance: () => {
        stopAutoTalk(true);

        if (dialogOpen.value) {
            dialog.value?.advance();

            return;
        }

        startDialog();
    },
    react: () => {
        bot.value?.react();
        dialog.value?.interrupt(BOT_REACTION);
    },
});

const onDialogClosed = (hadFocus: boolean) => {
    if (hadFocus) {
        bot.value?.focus();
    }
};

const roleIconColors = [
    'text-primary-strong',
    'text-brand-red-strong',
    'text-primary-strong',
];

const section = ref<HTMLElement | null>(null);
const botWrap = ref<HTMLElement | null>(null);
const bot = ref<InstanceType<typeof HeroBot> | null>(null);
const content = ref<HTMLElement | null>(null);
const greeting = ref<HTMLElement | null>(null);
const name = ref<HTMLElement | null>(null);
const roleList = ref<HTMLElement | null>(null);
const desc = ref<HTMLElement | null>(null);
const ctas = ref<HTMLElement | null>(null);
const hint = ref<HTMLElement | null>(null);

// The intro plays once; a later breakpoint change only rebuilds the parallax.
let introPlayed = false;
/** The intro is over (or never plays): Abot may start talking. */
const introDone = ref(false);

/* ---------- Abot greets on its own ---------- */

// Once per page load, this many seconds after the intro with the hero in
// view and nothing else open, Abot opens its dialog by itself instead of
// waiting for a click. Only from lg, where the dialog sits above the robot:
// below lg it would cover the name, so there the mini Abot does the
// unprompted talking.
const AUTO_TALK_AFTER = 1.5;
const TICK = 0.5;

let autoTalkTimer: ReturnType<typeof setInterval> | undefined;

const stopAutoTalk = (remember: boolean) => {
    clearInterval(autoTalkTimer);
    autoTalkTimer = undefined;

    if (remember) {
        greetedThisLoad = true;
    }
};

const heroInView = () => {
    const box = section.value?.getBoundingClientRect();

    return !!box && box.bottom > window.innerHeight * 0.6;
};

watch(introDone, (done) => {
    if (!done || autoTalkTimer || greetedThisLoad) {
        return;
    }

    let idle = 0;
    autoTalkTimer = setInterval(() => {
        const calm =
            !dialogOpen.value &&
            !away.value &&
            !abot?.contactOpen &&
            !document.hidden &&
            window.matchMedia('(min-width: 1024px)').matches &&
            heroInView();

        idle = calm ? idle + TICK : 0;

        if (idle >= AUTO_TALK_AFTER) {
            stopAutoTalk(true);
            startDialog();
        }
    }, TICK * 1000);
});

onBeforeUnmount(() => stopAutoTalk(false));

useMotion(section, ({ reduce, desktop }, context) => {
    // The dialog belongs to the hero: close it once the hero is mostly gone.
    ScrollTrigger.create({
        trigger: section.value,
        start: 'top top',
        end: 'bottom 25%',
        onLeave: () => dialog.value?.close(),
    });

    if (reduce) {
        introDone.value = true;

        return;
    }

    if (desktop) {
        const scrub = {
            trigger: section.value,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
        };

        gsap.to(content.value, {
            yPercent: -12,
            opacity: 0.35,
            ease: 'none',
            scrollTrigger: scrub,
        });
        gsap.to(botWrap.value, {
            y: -80,
            rotation: -4,
            ease: 'none',
            scrollTrigger: scrub,
        });
    }

    if (introPlayed) {
        return;
    }

    const roleItems = roleList.value?.children ?? [];
    const ctaItems = ctas.value?.children ?? [];

    gsap.set(name.value, { opacity: 0 });
    gsap.set([greeting.value, desc.value], { opacity: 0, y: 16 });
    gsap.set([roleItems, ctaItems], { opacity: 0, y: 12 });
    gsap.set(hint.value, { opacity: 0 });
    // With a splash, its Abot flies in to take the robot's place instead of
    // the robot popping in.
    const handOver = isSplashExpected();
    bot.value?.prepare(handOver);

    let timeline: gsap.core.Timeline | undefined;

    const cancel = whenFontsReady(context, () => {
        const split = splitLines(name.value!);

        timeline = gsap.timeline({
            onComplete: () => {
                introPlayed = true;
                introDone.value = true;
                split.revert();
                // Give the chips and secondary CTA their CSS hover lift back.
                releaseTransforms([roleItems, ctaItems]);
            },
        });

        timeline
            .to(greeting.value, { opacity: 1, y: 0 }, 0.1)
            .set(name.value, { opacity: 1 }, 0.2)
            .from(split.words, { yPercent: 110, stagger: 0.06 }, 0.2)
            .to(
                roleItems,
                { opacity: 1, y: 0, stagger: 0.06, duration: 0.6 },
                '-=0.5',
            )
            .to(desc.value, { opacity: 1, y: 0 }, '-=0.5')
            .to(
                ctaItems,
                { opacity: 1, y: 0, stagger: 0.08, duration: 0.6 },
                '-=0.55',
            )
            .to(hint.value, { opacity: 1, duration: 0.6 }, '-=0.3');

        // Added last so its longer wave doesn't push the relative text positions.
        bot.value?.enter(timeline, 0, handOver);
        playHeroIntro(timeline);
    });

    return () => {
        cancel();

        if (timeline) {
            discardHeroIntro(timeline);
        }
    };
});
</script>

<template>
    <!-- Stacked and centred below lg (robot on top), two columns from lg:
         text left, robot right. Text comes first in the DOM for reading order. -->
    <section
        id="home"
        ref="section"
        class="relative container-page grid min-h-[100svh] content-center items-center gap-y-3 pt-24 pb-20 text-center sm:gap-y-4 sm:pt-28 lg:grid-cols-[1.15fr_0.85fr] lg:gap-x-12 lg:text-left short:grid-cols-[1.4fr_0.6fr] short:gap-x-8 short:pt-16 short:pb-6 short:text-left"
    >
        <div
            ref="content"
            class="flex flex-col items-center lg:items-start short:items-start"
        >
            <h1 class="max-w-5xl font-bold text-foreground">
                <span
                    ref="greeting"
                    class="block text-2xl sm:text-3xl md:text-4xl short:text-xl"
                >
                    Hi, I'm
                </span>
                <span
                    ref="name"
                    class="mt-2 block text-display text-primary short:text-3xl"
                >
                    {{ HERO_NAME }}
                </span>
            </h1>

            <ul
                v-if="roles.length"
                ref="roleList"
                class="mt-8 flex flex-wrap justify-center gap-2 sm:gap-3 lg:justify-start short:mt-4 short:justify-start"
                aria-label="Roles"
            >
                <li
                    v-for="(role, index) in roles"
                    :key="index"
                    class="inline-flex items-center gap-2 rounded-lg surface-glass px-3 py-1.5 text-sm font-semibold text-foreground transition-transform duration-300 ease-out-expo hover:-translate-y-0.5 sm:px-3.5 sm:py-2"
                >
                    <component
                        :is="role.icon"
                        v-if="role.icon"
                        class="size-4"
                        :class="roleIconColors[index % roleIconColors.length]"
                        aria-hidden="true"
                    />
                    {{ role.name }}
                </li>
            </ul>

            <p
                ref="desc"
                class="mt-6 max-w-2xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg short:mt-3 short:text-sm"
            >
                {{ personal.desc }}
            </p>

            <div
                ref="ctas"
                class="mt-10 flex flex-row flex-wrap items-center justify-center gap-3 lg:justify-start short:mt-5 short:justify-start"
            >
                <!-- Buttons stay put on hover; only colour and their icons move -->
                <a
                    href="#project"
                    class="group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold whitespace-nowrap text-primary-foreground shadow-glow focus-ring transition-[filter] duration-300 ease-out-expo hover:brightness-110 sm:h-12 sm:px-7 sm:text-base"
                >
                    View Projects
                    <ArrowRight
                        class="size-4 transition-transform duration-300 group-hover:translate-x-1"
                        aria-hidden="true"
                    />
                </a>
                <a
                    href="#achievement"
                    class="group inline-flex h-11 items-center justify-center gap-2 rounded-full surface-glass px-5 text-sm font-semibold whitespace-nowrap text-foreground focus-ring transition-colors duration-300 ease-out-expo hover:text-brand-red-strong sm:h-12 sm:px-7 sm:text-base"
                >
                    <Medal
                        class="size-4 transition-transform duration-300 group-hover:rotate-12"
                        aria-hidden="true"
                    />
                    Achievement
                </a>
            </div>
        </div>

        <!-- The splash's closing circle lands on this box. It is never
             transformed during the intro, unlike the robot inside it. -->
        <div
            ref="botWrap"
            data-intro-target
            class="relative order-first flex justify-center lg:order-none short:order-none"
        >
            <HeroBot
                ref="bot"
                :class="away && 'invisible'"
                :expanded="dialogOpen"
                controls="abot-dialog"
                @click="onBotClick"
            />
            <BotDialog
                id="abot-dialog"
                ref="dialog"
                v-model:open="dialogOpen"
                :pages="dialogPages"
                @page="bot?.gesture($event)"
                @speaking="bot?.speak($event)"
                @closed="onDialogClosed"
            />
        </div>

        <a
            ref="hint"
            href="#about"
            class="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1 rounded-full p-2 text-xs font-medium text-muted-foreground focus-ring transition-colors hover:text-foreground sm:flex short:hidden"
            aria-label="Scroll to About section"
        >
            <span
                class="flex h-9 w-6 justify-center rounded-full border-2 border-current pt-1.5"
                aria-hidden="true"
            >
                <span
                    class="block h-2 w-1 animate-scroll-hint rounded-full bg-current"
                />
            </span>
            <ChevronDown class="size-3.5" aria-hidden="true" />
        </a>
    </section>
</template>
