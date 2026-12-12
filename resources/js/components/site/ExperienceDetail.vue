<script setup lang="ts">
import type { ExperienceEntry } from './types';

/**
 * One work or education entry in full: heading, organisation, facts and
 * description. `compact` leaves the heading out, for the mobile accordion
 * whose trigger already shows it.
 */
defineProps<{
    entry: ExperienceEntry;
    compact?: boolean;
}>();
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
            class="space-y-4 border-t border-border"
            :class="compact ? 'mt-4 pt-4' : 'mt-5 pt-5'"
        >
            <template v-for="(block, index) in entry.body" :key="index">
                <p
                    v-if="block.type === 'text'"
                    class="leading-relaxed text-pretty text-muted-foreground"
                    :class="
                        index === 0 && !compact
                            ? 'text-base sm:text-lg'
                            : 'text-sm sm:text-base'
                    "
                >
                    {{ block.text }}
                </p>
                <ul v-else class="space-y-3">
                    <li
                        v-for="(line, i) in block.items"
                        :key="i"
                        class="relative pl-5 text-sm leading-relaxed text-pretty text-foreground sm:text-base"
                    >
                        <span
                            class="absolute top-[0.6em] left-0.5 size-1.5 rounded-full bg-brand-red"
                            aria-hidden="true"
                        />
                        {{ line }}
                    </li>
                </ul>
            </template>
        </div>
    </article>
</template>
