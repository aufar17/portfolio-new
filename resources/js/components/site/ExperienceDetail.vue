<script setup lang="ts">
import { computed } from 'vue';
import { splitSections } from '@/lib/richText';
import RichText from './RichText.vue';
import type { ExperienceEntry } from './types';

/**
 * One work or education entry in full: heading, organisation, facts and
 * description. `compact` leaves the heading out, for the mobile accordion
 * whose trigger already shows it.
 */
const props = defineProps<{
    entry: ExperienceEntry;
    compact?: boolean;
}>();

// "## Heading" lines in the description become small titles here.
const sections = computed(() => splitSections(props.entry.body));
</script>

<template>
    <article>
        <header v-if="!compact">
            <div
                class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2"
            >
                <h3
                    class="text-xl leading-tight font-bold text-balance text-foreground sm:text-2xl"
                >
                    {{ entry.heading }}
                </h3>
                <span
                    v-if="entry.current"
                    class="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-red/10 px-2.5 py-1 text-xs font-semibold text-brand-red-strong"
                >
                    <span
                        class="size-1.5 rounded-full bg-current"
                        aria-hidden="true"
                    />
                    Current
                </span>
            </div>
            <p
                class="mt-1.5 text-sm font-medium text-primary-strong sm:text-base"
            >
                {{ entry.org }}
            </p>
        </header>

        <dl
            v-if="entry.facts.length"
            class="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border sm:grid-cols-3"
            :class="compact ? 'pt-4' : 'mt-6 pt-5'"
        >
            <div v-for="fact in entry.facts" :key="fact.label" class="min-w-0">
                <dt
                    class="text-[0.6875rem] font-semibold tracking-wider text-muted-foreground uppercase"
                >
                    {{ fact.label }}
                </dt>
                <dd class="mt-1 text-sm font-medium text-foreground">
                    {{ fact.value }}
                </dd>
            </div>
        </dl>

        <div
            v-if="entry.body.length"
            class="space-y-5 border-t border-border text-sm leading-relaxed text-muted-foreground sm:text-base"
            :class="compact ? 'mt-4 pt-4' : 'mt-5 pt-5'"
        >
            <div v-for="(section, index) in sections" :key="index">
                <h4
                    v-if="section.title"
                    class="mb-3 text-xs font-semibold tracking-wider text-foreground uppercase"
                >
                    {{ section.title }}
                </h4>
                <RichText
                    :blocks="section.blocks"
                    :lead="index === 0 && !compact"
                />
            </div>
        </div>
    </article>
</template>
