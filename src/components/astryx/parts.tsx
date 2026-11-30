// Shared Astryx building blocks for the portfolio: section headings, metric
// grids and the site's icon set (Lucide, the icon family Astryx Neutral uses).
import type { ComponentType, ReactNode, SVGProps } from 'react';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  Bot,
  CircleCheck,
  Copy,
  Cpu,
  Database,
  Download,
  FileText,
  Layers,
  Mail,
  MapPin,
  Menu,
  Moon,
  Printer,
  Shield,
  Sun,
  X,
} from 'lucide-react';

/** The site's icon names (as used in profile.ts) mapped to Lucide components. */
export const ICONS: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  'arrow-right': ArrowRight,
  'arrow-left': ArrowLeft,
  'arrow-up-right': ArrowUpRight,
  award: Award,
  bot: Bot,
  check: CircleCheck,
  copy: Copy,
  cpu: Cpu,
  database: Database,
  download: Download,
  'file-text': FileText,
  layers: Layers,
  mail: Mail,
  pin: MapPin,
  menu: Menu,
  moon: Moon,
  printer: Printer,
  shield: Shield,
  sun: Sun,
  x: X,
};

/** Small eyebrow above a heading: an optional index ("01") or live dot, then the name. */
export function Eyebrow({ index, label, isLive }: { index?: string; label: string; isLive?: boolean }) {
  return (
    <HStack gap={2} vAlign="center">
      {isLive && <StatusDot variant="accent" label="Live" isPulsing />}
      {index && (
        <Text type="code" size="sm" color="accent">
          {index}
        </Text>
      )}
      <Text type="label" size="sm" color="secondary">
        {label}
      </Text>
    </HStack>
  );
}

/** Eyebrow + h2 + optional lead paragraph, the head of every page section. */
export function SectionHead(props: { index?: string; eyebrow: string; title: string; titleId: string; lead?: ReactNode; isLive?: boolean; level?: 1 | 2 | 3 }) {
  return (
    <VStack gap={3}>
      <Eyebrow index={props.index} label={props.eyebrow} isLive={props.isLive} />
      <Heading level={props.level ?? 2} type={props.level === 1 ? 'display-1' : 'display-2'} id={props.titleId} textWrap="balance">
        {props.title}
      </Heading>
      {props.lead && (
        <Text type="large" weight="normal" color="secondary" textWrap="pretty" as="p">
          {props.lead}
        </Text>
      )}
    </VStack>
  );
}

export interface MetricItem {
  value: string;
  label: string;
  note?: string;
}

/** Measured numbers as a grid of cards: the number in accent, what it measures, and its context. */
export function MetricGrid({ metrics, size = 'md' }: { metrics: readonly MetricItem[]; size?: 'md' | 'lg' }) {
  return (
    <Grid columns={{ minWidth: size === 'lg' ? 220 : 200, max: size === 'lg' ? 5 : 4 }} gap={3}>
      {metrics.map((m) => (
        <Card key={m.label} padding={5}>
          <VStack gap={2}>
            <Text type={size === 'lg' ? 'display-2' : 'display-3'} color="accent" hasTabularNumbers>
              {m.value}
            </Text>
            <Text type="body" weight="medium">
              {m.label}
            </Text>
            {m.note && (
              <Text type="supporting" color="secondary">
                {m.note}
              </Text>
            )}
          </VStack>
        </Card>
      ))}
    </Grid>
  );
}
