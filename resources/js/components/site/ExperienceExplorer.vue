<script setup lang="ts">
import { useResizeObserver } from '@vueuse/core';
import { ChevronDown } from 'lucide-vue-next';
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { gsap, ScrollTrigger } from '@/motion/gsap';
import { useMotion } from '@/motion/useMotion';
import ExperienceDetail from './ExperienceDetail.vue';
import type { ExperienceEntry } from './types';

/**
 * Work or education history in two layouts, switched by CSS so the server
 * render already has the right one:
 *
 * - below lg, an accordion on a timeline rail: each entry opens in place
 *   (several may be open), the newest open to begin with;
 * - from lg, the history list on the left and one detail panel on the right
 *   (WAI-ARIA tabs), with an indicator that slides to the selected entry.
 */
const props = defineProps<{
    id: string;
    items: ExperienceEntry[];
    emptyText?: string;
}>();

/* ---------- Mobile: accordion ---------- */

const openIds = ref(new Set<ExperienceEntry['id']>());
const isOpen = (item: ExperienceEntry) => openIds.value.has(item.id);

const toggle = (item: ExperienceEntry) => {
    const next = new Set(openIds.value);

    if (!next.delete(item.id)) {
        next.add(item.id);
    }

    openIds.value = next;
};

const triggerId = (item: ExperienceEntry) => `${props.id}-acc-${item.id}`;
const regionId = (item: ExperienceEntry) => `${props.id}-acc-${item.id}-body`;

/* ---------- Desktop: tabs ---------- */

const active = ref(0);
const entry = computed(() => props.items[active.value]);

watch(
    () => props.items,
    (items) => {
        active.value = 0;
        openIds.value = new Set(items[0] ? [items[0].id] : []);
    },
    { immediate: true },
);

const list = ref<HTMLElement | null>(null);
const indicator = ref({ y: 0, height: 0 });
// The first placement jumps; later ones slide.
const indicatorReady = ref(false);

const tabId = (index: number) => `${props.id}-tab-${props.items[index]?.id}`;
const panelId = computed(() => `${props.id}-panel`);

const tabAt = (index: number) =>
    list.value?.querySelector<HTMLElement>(`#${CSS.escape(tabId(index))}`);

const placeIndicator = () => {
    const tab = tabAt(active.value);

    // Hidden below lg: nothing to measure.
    if (tab?.offsetHeight) {
        indicator.value = { y: tab.offsetTop, height: tab.offsetHeight };
    }
};

const select = (index: number, focus = false) => {
    active.value = index;

    if (focus) {
        tabAt(index)?.focus();
    }
};

const onKeydown = (event: KeyboardEvent) => {
    const last = props.items.length - 1;
    const index = active.value;
    const keyMap: Record<string, number> = {
        ArrowDown: index === last ? 0 : index + 1,
        ArrowRight: index === last ? 0 : index + 1,
        ArrowUp: index === 0 ? last : index - 1,
        ArrowLeft: index === 0 ? last : index - 1,
        Home: 0,
        End: last,
    };

    if (event.key in keyMap) {
        event.preventDefault();
        select(keyMap[event.key], true);
    }
};

watch([active, () => props.items], () => nextTick(placeIndicator));
// Also fires when the list appears on crossing into lg.
useResizeObserver(list, placeIndicator);

onMounted(() => {
    placeIndicator();
    document.fonts?.ready.then(placeIndicator);
    requestAnimationFrame(() => (indicatorReady.value = true));
});

/* ---------- Motion ---------- */

// Heights change as entries open or switch; later triggers must re-measure.
const refreshScroll = () => ScrollTrigger.refresh();

const root = ref<HTMLElement | null>(null);

useMotion(root, ({ reduce, desktop }) => {
    if (reduce || !root.value) {
        return;
    }

    gsap.timeline({
        scrollTrigger: { trigger: root.value, start: 'top 80%', once: true },
    })
        .from('[data-xp-item]', {
            opacity: 0,
            x: desktop ? -20 : 0,
            y: desktop ? 0 : 16,
            stagger: desktop ? 0.07 : 0.06,
            duration: 0.6,
        })
        .from('[data-xp-rail]', { scaleY: 0, duration: 0.9 }, 0)
        .from('[data-xp-indicator]', { opacity: 0, duration: 0.4 }, 0.15)
        .from('[data-xp-panel]', { opacity: 0, y: 28 }, 0.1);
});
</script>

<template>
    <div v-if="items.length" ref="root">
        <!-- Below lg: accordion on a timeline rail -->
        <ol class="relative lg:hidden">
            <span
                data-xp-rail
                class="absolute top-6 bottom-6 left-[7px] w-px origin-top bg-gradient-to-b from-primary/70 via-brand-red/40 to-border"
                aria-hidden="true"
            />

            <li
                v-for="item in items"
                :key="item.id"
                data-xp-item
                class="relative pb-3 pl-7 last:pb-0"
            >
                <!-- Timeline dot: filled while open, red while ongoing -->
                <span
                    class="absolute top-[1.375rem] left-0 grid size-[15px] place-items-center rounded-full border-2 bg-background transition-colors duration-300"
                    :class="
                        item.current ? 'border-brand-red' : 'border-primary'
                    "
                    aria-hidden="true"
                >
                    <span
                        class="size-1.5 rounded-full transition-transform duration-300 ease-out-expo motion-reduce:transition-none"
                        :class="[
                            item.current ? 'bg-brand-red' : 'bg-primary',
                            isOpen(item) ? 'scale-100' : 'scale-0',
                        ]"
                    />
                </span>

                <div
                    class="rounded-2xl border transition-[background-color,border-color,box-shadow] duration-300"
                    :class="
                        isOpen(item)
                            ? 'border-border bg-card shadow-soft'
                            : 'border-border/60 bg-card/40 hover:bg-card/70'
                    "
                >
                    <h3>
                        <button
                            :id="triggerId(item)"
                            type="button"
                            class="flex w-full items-start gap-3 rounded-2xl p-4 text-left focus-ring"
                            :aria-expanded="isOpen(item)"
                            :aria-controls="regionId(item)"
                            @click="toggle(item)"
                        >
                            <span class="min-w-0 flex-1">
                                <span
                                    class="flex flex-wrap items-center gap-x-2 gap-y-1"
                                >
                                    <span
                                        class="text-[0.9375rem] leading-snug font-semibold text-foreground"
                                    >
                                        {{ item.org }}
                                    </span>
                                    <span
                                        v-if="item.current"
                                        class="inline-flex items-center gap-1 rounded-full bg-brand-red/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-brand-red-strong"
                                    >
                                        <span
                                            class="size-1 rounded-full bg-current"
                                            aria-hidden="true"
                                        />
                                        Current
                                    </span>
                                </span>
                                <span
                                    class="mt-1 block text-sm font-medium text-primary-strong"
                                >
                                    {{ item.heading }}
                                </span>
                                <span
                                    class="mt-0.5 block text-xs text-muted-foreground"
                                >
                                    {{ item.period }}
                                </span>
                            </span>
                            <span
                                class="grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-300"
                                :class="
                                    isOpen(item)
                                        ? 'bg-primary text-primary-foreground'
                                        : 'bg-muted text-muted-foreground'
                                "
                                aria-hidden="true"
                            >
                                <ChevronDown
                                    class="size-4 transition-transform duration-300 ease-out-expo motion-reduce:transition-none"
                                    :class="isOpen(item) && 'rotate-180'"
                                />
                            </span>
                        </button>
                    </h3>

                    <!-- 0fr → 1fr animates to the content's own height -->
                    <div
                        :id="regionId(item)"
                        role="region"
                        :aria-labelledby="triggerId(item)"
                        :inert="!isOpen(item)"
                        class="grid transition-[grid-template-rows] duration-300 ease-out-expo motion-reduce:transition-none"
                        :class="
                            isOpen(item) ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                        "
                        @transitionend.self="refreshScroll"
                    >
                        <div class="overflow-hidden">
                            <div class="px-4 pb-5">
                                <ExperienceDetail :entry="item" compact />
                            </div>
                        </div>
                    </div>
                </div>
            </li>
        </ol>

        <!-- From lg: history list left, detail panel right -->
        <div
            class="hidden items-start gap-10 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
        >
            <div
                ref="list"
                role="tablist"
                aria-orientation="vertical"
                aria-label="History"
                class="relative flex flex-col gap-1 py-1"
                @keydown="onKeydown"
            >
                <span
                    data-xp-indicator
                    class="pointer-events-none absolute inset-x-0 top-0 rounded-2xl border border-border bg-card shadow-soft"
                    :class="
                        indicatorReady &&
                        'transition-[translate,height] duration-300 ease-out-expo motion-reduce:transition-none'
                    "
                    :style="{
                        translate: `0 ${indicator.y}px`,
                        height: `${indicator.height}px`,
                    }"
                    aria-hidden="true"
                >
                    <span
                        class="absolute top-3.5 bottom-3.5 left-0 w-[3px] rounded-full bg-primary"
                    />
                </span>

                <button
                    v-for="(item, index) in items"
                    :id="tabId(index)"
                    :key="item.id"
                    data-xp-item
                    type="button"
                    role="tab"
                    :aria-selected="index === active"
                    :aria-controls="panelId"
                    :tabindex="index === active ? 0 : -1"
                    class="group relative flex w-full flex-col gap-1 rounded-2xl px-5 py-4 text-left focus-ring transition-colors duration-200"
                    :class="index !== active && 'hover:bg-muted/60'"
                    @click="select(index)"
                >
                    <span
                        class="flex items-center gap-2 text-base leading-snug font-semibold transition-colors duration-200"
                        :class="
                            index === active
                                ? 'text-foreground'
                                : 'text-foreground/75 group-hover:text-foreground'
                        "
                    >
                        <span class="line-clamp-2">{{ item.org }}</span>
                        <span
                            v-if="item.current"
                            class="size-1.5 shrink-0 rounded-full bg-brand-red"
                            aria-hidden="true"
                        />
                    </span>
                    <span
                        class="line-clamp-2 text-[0.8125rem] leading-snug text-muted-foreground"
                    >
                        {{ item.heading }} · {{ item.period }}
                    </span>
                </button>
            </div>

            <div
                :id="panelId"
                data-xp-panel
                role="tabpanel"
                :aria-labelledby="tabId(active)"
                tabindex="0"
                class="rounded-3xl surface-glass p-8 focus-ring"
            >
                <Transition
                    mode="out-in"
                    enter-active-class="transition duration-300 ease-out-expo motion-reduce:transition-none"
                    enter-from-class="translate-y-2 opacity-0"
                    leave-active-class="transition duration-150 ease-out-expo motion-reduce:transition-none"
                    leave-to-class="opacity-0"
                    @after-enter="refreshScroll"
                >
                    <ExperienceDetail
                        v-if="entry"
                        :key="entry.id"
                        :entry="entry"
                    />
                </Transition>
            </div>
        </div>
    </div>

    <p v-else class="py-10 text-center text-sm text-muted-foreground">
        {{ emptyText ?? 'No data yet.' }}
    </p>
</template>
