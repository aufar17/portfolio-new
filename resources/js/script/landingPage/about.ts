import { BriefcaseBusiness, GraduationCap } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import type {
    ExperienceBlock,
    ExperienceEntry,
    SegmentOption,
} from '@/components/site/types';
import { storageUrl } from '@/lib/utils';
import { gsap, ScrollTrigger } from '@/motion/gsap';
import { useMotion } from '@/motion/useMotion';

type Tab = 'work' | 'education';

export function UserAboutScript({
    personal,
    works = [],
    educations = [],
}: {
    personal: any;
    works?: any[];
    educations?: any[];
}) {
    const stats = [
        { value: 1, suffix: '+', title: 'Experience' },
        { value: 10, suffix: '+', title: 'Projects' },
        { value: 5, suffix: '+', title: 'Achievements' },
    ];

    const avatarUrl = computed(
        () =>
            storageUrl(personal?.photo) ??
            `https://ui-avatars.com/api/?name=${encodeURIComponent('Muammar Aufar')}`,
    );

    const workItems = computed<ExperienceEntry[]>(() =>
        byLatestStart(works).map((work) => {
            const duration = durationLabel(work.start, work.end);

            return {
                id: work.id,
                org: work.company,
                heading: work.role,
                period: work.date_range,
                current: !!work.start && !work.end,
                facts: toFacts([
                    { label: 'Employment', value: work.status },
                    { label: 'Period', value: work.date_range },
                    { label: 'Duration', value: duration },
                ]),
                body: toBlocks(work.desc),
            };
        }),
    );

    const educationItems = computed<ExperienceEntry[]>(() =>
        byLatestStart(educations).map((education) => {
            const duration = durationLabel(education.start, education.end);

            return {
                id: education.id,
                org: education.institution,
                heading: education.major,
                period: education.date_range,
                current: !!education.start && !education.end,
                facts: toFacts([
                    { label: 'Degree', value: education.title },
                    { label: 'Period', value: education.date_range },
                    { label: 'Duration', value: duration },
                ]),
                body: toBlocks(education.description),
            };
        }),
    );

    const activeTab = ref<Tab>('work');
    const tabs = computed<SegmentOption<Tab>[]>(() => [
        {
            value: 'work',
            label: 'Work',
            icon: BriefcaseBusiness,
            count: workItems.value.length,
        },
        {
            value: 'education',
            label: 'Education',
            icon: GraduationCap,
            count: educationItems.value.length,
        },
    ]);

    // Final values by default so the numbers are right without motion.
    const finalStats = stats.map((item) => item.value);
    const animatedStats = ref([...finalStats]);
    const statsRef = ref<HTMLElement | null>(null);

    useMotion(statsRef, ({ reduce }, context) => {
        if (reduce) {
            return;
        }

        const counters = stats.map(() => ({ value: 0 }));
        animatedStats.value = finalStats.map(() => 0);

        ScrollTrigger.create({
            trigger: statsRef.value,
            start: 'top 85%',
            once: true,
            onEnter: () =>
                context.add(() =>
                    counters.forEach((counter, index) =>
                        gsap.to(counter, {
                            value: finalStats[index],
                            duration: 1.4,
                            onUpdate: () => {
                                animatedStats.value[index] = Math.round(
                                    counter.value,
                                );
                            },
                        }),
                    ),
                ),
        });

        return () => {
            animatedStats.value = [...finalStats];
        };
    });

    return {
        statsRef,
        avatarUrl,
        activeTab,
        tabs,
        workItems,
        educationItems,
        animatedStats,
        stats,
    };
}

/* ---------- Experience helpers ---------- */

/** Admin placeholders such as "-" count as empty. */
const filled = (value: unknown) => {
    const text = typeof value === 'string' ? value.trim() : '';

    return text && text !== '-' ? text : undefined;
};

/** Drops facts without a value; values are trimmed. */
const toFacts = (facts: { label: string; value?: string | null }[]) =>
    facts.flatMap(({ label, value }) => {
        const text = filled(value);

        return text ? [{ label, value: text }] : [];
    });

/** Newest first. `start` is "YYYY-MM" (work) or "YYYY" (education). */
const byLatestStart = <T extends { start?: string | null }>(items: T[]) =>
    [...items].sort((a, b) => (b.start ?? '').localeCompare(a.start ?? ''));

/** "YYYY" or "YYYY-MM" as a month count since year 0. */
const toMonths = (value: string) => {
    const [year, month] = value.split('-').map(Number);

    return Number.isNaN(year) ? null : year * 12 + ((month || 1) - 1);
};

/**
 * Length of a period, counting both end months ("Dec 2024 — Dec 2025" is
 * 1 yr 1 mo). Year-only periods count whole years. Open periods run to now.
 */
function durationLabel(start?: string | null, end?: string | null) {
    if (!start) {
        return undefined;
    }

    const now = new Date();
    const yearOnly = !start.includes('-');
    const from = toMonths(start);
    const to = end
        ? toMonths(end)
        : now.getFullYear() * 12 + (yearOnly ? 0 : now.getMonth());

    if (from === null || to === null || to < from) {
        return undefined;
    }

    const total = yearOnly ? to - from : to - from + 1;
    const years = Math.floor(total / 12);
    const months = total % 12;
    const parts = [
        years && `${years} yr${years > 1 ? 's' : ''}`,
        months && `${months} mo${months > 1 ? 's' : ''}`,
    ].filter(Boolean);

    return parts.length ? parts.join(' ') : yearOnly ? '< 1 yr' : '1 mo';
}

const BULLET = /^\s*(?:[-*•–]|\d+[.)])\s+/;

/**
 * Splits a free-text description into paragraphs and bullet lists: lines
 * starting with "-", "*", "•" or "1." become list items, other lines
 * paragraphs.
 */
function toBlocks(text?: string | null): ExperienceBlock[] {
    const blocks: ExperienceBlock[] = [];

    (text ?? '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .forEach((line) => {
            const last = blocks.at(-1);

            if (!BULLET.test(line)) {
                blocks.push({ type: 'text', text: line });
            } else if (last?.type === 'list') {
                last.items.push(line.replace(BULLET, ''));
            } else {
                blocks.push({
                    type: 'list',
                    items: [line.replace(BULLET, '')],
                });
            }
        });

    return blocks;
}
