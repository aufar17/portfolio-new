<script setup lang="ts">
import type { RichBlock } from '@/lib/richText';
import RichInline from './RichInline.vue';

/**
 * Paragraphs and bullet lists from `parseRichText` (headings are left to
 * the caller, which splits the blocks into sections). Paragraphs take the
 * surrounding text colour and size; `lead` makes the first one larger.
 */
defineProps<{
    blocks: RichBlock[];
    lead?: boolean;
}>();
</script>

<template>
    <div class="space-y-4">
        <template v-for="(block, index) in blocks" :key="index">
            <p
                v-if="block.type === 'text'"
                class="text-pretty"
                :class="lead && index === 0 && 'text-base sm:text-lg'"
            >
                <RichInline :segments="block.text" />
            </p>
            <ul v-else-if="block.type === 'list'" class="space-y-3">
                <li
                    v-for="(item, i) in block.items"
                    :key="i"
                    class="relative pl-5 text-pretty text-foreground"
                >
                    <span
                        class="absolute top-[0.6em] left-0.5 size-1.5 rounded-full bg-brand-red"
                        aria-hidden="true"
                    />
                    <RichInline :segments="item" />
                </li>
            </ul>
        </template>
    </div>
</template>
