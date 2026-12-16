<script setup lang="ts">
import { computed } from 'vue';
import RichText from '@/components/site/RichText.vue';
import { parseRichText, splitSections } from '@/lib/richText';

/**
 * Cheat sheet for the description format (lib/richText.ts) plus a live
 * preview of what the public page will show.
 */
const props = defineProps<{
    text?: string | null;
    /** Title of the part before the first heading on the public page. */
    introTitle?: string;
}>();

const sections = computed(() => splitSections(parseRichText(props.text)));
const hasContent = computed(() =>
    sections.value.some((section) => section.blocks.length || section.title),
);

const rules = [
    { code: '## Key Role', result: 'starts a new section titled "Key Role"' },
    { code: '- Built the REST API', result: 'a bullet point' },
    { code: 'Made with ==Laravel 12==', result: 'yellow highlight' },
];
</script>

<template>
    <div class="rounded-lg border border-border bg-muted/40 p-3 text-xs">
        <p class="font-semibold text-foreground">Formatting</p>
        <ul class="mt-2 space-y-1.5 text-muted-foreground">
            <li v-for="rule in rules" :key="rule.code">
                <code
                    class="rounded bg-background px-1.5 py-0.5 font-mono text-[0.6875rem] text-foreground"
                    >{{ rule.code }}</code
                >
                → {{ rule.result }}
            </li>
            <li>
                One line = one paragraph. Text before the first ## is the
                {{ introTitle ?? 'overview' }}.
            </li>
        </ul>

        <details v-if="hasContent" class="group mt-3">
            <summary
                class="cursor-pointer font-semibold text-primary-strong select-none"
            >
                Preview
            </summary>
            <div
                class="mt-3 space-y-4 rounded-md bg-background p-3 text-sm leading-relaxed text-muted-foreground"
            >
                <section v-for="(section, index) in sections" :key="index">
                    <p
                        v-if="section.title || index === 0"
                        class="mb-2 text-sm font-bold text-foreground"
                    >
                        {{ section.title ?? introTitle ?? 'Overview' }}
                    </p>
                    <RichText :blocks="section.blocks" />
                </section>
            </div>
        </details>
    </div>
</template>
