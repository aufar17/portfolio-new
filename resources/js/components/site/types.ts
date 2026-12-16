import type { Component } from 'vue';
import type { RichBlock } from '@/lib/richText';

export type SegmentOption<V extends string> = {
    value: V;
    label: string;
    icon?: Component;
    /** Shown as a small badge next to the label. */
    count?: number;
};

/** One work or education entry for `ExperienceExplorer`. */
export type ExperienceEntry = {
    id: number | string;
    /** Company or institution: the list item's title. */
    org: string;
    /** Role or field of study: the detail panel's heading. */
    heading: string;
    period: string;
    current: boolean;
    /** Employment type or degree, period and duration. */
    facts: { label: string; value: string }[];
    /** The description, parsed by lib/richText.ts. */
    body: RichBlock[];
};
