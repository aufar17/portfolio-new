<script setup lang="ts">
import type { Inline } from '@/lib/richText';

/** Inline text with `==highlights==` as yellow `<mark>`s (lib/richText.ts). */
defineProps<{
    segments: Inline;
}>();
</script>

<template>
    <template v-for="(segment, index) in segments" :key="index">
        <mark
            v-if="segment.mark"
            class="rounded-[0.3em] bg-yellow-300/70 box-decoration-clone px-1 text-foreground dark:bg-yellow-300/25 dark:text-yellow-100"
            >{{ segment.text }}</mark
        >
        <template v-else>{{ segment.text }}</template>
    </template>
</template>
