// Home page sections built from Astryx components. Astro renders them to
// static HTML (no client directive). Buttons that open a case study carry
// data-open-cs, and the dialog controls carry data-close: index.astro's small
// script handles those, so none of this needs React in the browser.
import { Heading, Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Icon } from '@astryxdesign/core/Icon';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Token } from '@astryxdesign/core/Token';
import { Link } from '@astryxdesign/core/Link';
import { AstryxScope } from './AstryxScope';
import { Eyebrow, ICONS, MetricGrid, SectionHead, type MetricItem } from './parts';

const ArrowRight = ICONS['arrow-right'];

/** A section heading on its own (for sections whose body is not an Astryx part). */
export function Head(props: { index?: string; eyebrow: string; title: string; titleId: string; lead?: string; isLive?: boolean; level?: 1 | 2 | 3 }) {
  return (
    <AstryxScope>
      <SectionHead {...props} />
    </AstryxScope>
  );
}

/** Opens a case study through index.astro's dialog script. */
function CaseStudyButton({ slug, label, text = 'Case study' }: { slug: string; label: string; text?: string }) {
  return (
    <Button variant="ghost" size="sm" label={label} data-open-cs={slug} aria-haspopup="dialog" endContent={<Icon icon={ArrowRight} size="sm" />}>
      {text}
    </Button>
  );
}

/* ---------------------------------------------------------------- Hero */

export function HeroIntro(props: { eyebrow: string; title: string; lead: string; resumeHref: string; explorerHref: string; facts: string[] }) {
  return (
    <AstryxScope>
      <VStack gap={6}>
        <HStack gap={2} vAlign="center" data-intro>
          <StatusDot variant="accent" label="Available" isPulsing />
          <Text type="label" size="sm" color="secondary">
            {props.eyebrow}
          </Text>
        </HStack>
        <VStack data-intro>
          <Heading level={1} type="display-1" id="hero-h" textWrap="balance">
            {props.title}
          </Heading>
        </VStack>
        <VStack data-intro>
          <Text type="large" weight="normal" color="secondary" textWrap="pretty" as="p">
            {props.lead}
          </Text>
        </VStack>
        <HStack gap={2} wrap="wrap" data-intro>
          <Button href="#projects" variant="primary" size="lg" label="View work" />
          <Button href={props.resumeHref} size="lg" label="Résumé (PDF)" icon={<Icon icon={ICONS['file-text']} size="sm" />} />
          <Button href={props.explorerHref} variant="ghost" size="lg" label="AI Explorer" endContent={<Icon icon={ArrowRight} size="sm" />} />
        </HStack>
        <HStack gap={4} wrap="wrap" data-intro>
          {props.facts.map((f) => (
            <Text key={f} type="code" size="sm" color="secondary">
              {f}
            </Text>
          ))}
        </HStack>
      </VStack>
    </AstryxScope>
  );
}

export function ProofTiles({ tiles }: { tiles: readonly MetricItem[] }) {
  return (
    <AstryxScope>
      <MetricGrid metrics={tiles} size="lg" />
    </AstryxScope>
  );
}

/* ------------------------------------------------------------- Results */

export interface ResultChart {
  title: string;
  project: string;
  slug: string;
  note: string;
  headline: string;
  max: number;
  rows: { label: string; value: number; text: string; after?: boolean }[];
}

export function ResultsGrid({ charts }: { charts: ResultChart[] }) {
  return (
    <AstryxScope>
      <Grid columns={{ minWidth: 340, max: 3 }} gap={3}>
        {charts.map((c) => (
          <Card key={c.title} padding={5}>
            <VStack gap={4}>
              <HStack gap={3} hAlign="between" vAlign="start">
                <VStack gap={1}>
                  <Heading level={3}>{c.title}</Heading>
                  <Text type="supporting" color="secondary">
                    {c.note}
                  </Text>
                </VStack>
                <Text type="display-3" color="accent" hasTabularNumbers textWrap="nowrap">
                  {c.headline}
                </Text>
              </HStack>
              <VStack gap={3}>
                {c.rows.map((r) => (
                  <ProgressBar
                    key={r.label}
                    label={r.label}
                    value={Math.max(r.value, r.value > 0 ? c.max * 0.008 : 0)}
                    max={c.max}
                    variant={r.after ? 'accent' : 'neutral'}
                    hasValueLabel
                    formatValueLabel={() => r.text}
                  />
                ))}
              </VStack>
              <HStack>
                <CaseStudyButton slug={c.slug} label={`Source: ${c.project} (open the case study)`} text={`Source: ${c.project}`} />
              </HStack>
            </VStack>
          </Card>
        ))}
      </Grid>
    </AstryxScope>
  );
}

/* ---------------------------------------------------------- Experience */

export function ExperienceSection(props: {
  job: { company: string; role: string; location: string; start: string; end: string; summary: string; highlights: readonly { slug: string; name: string; text: string }[] };
  awards: readonly { title: string; detail: string }[];
  education: { degree: string; school: string; period: string; grade: string };
  certifications: readonly string[];
}) {
  const { job } = props;
  return (
    <AstryxScope>
      <VStack gap={8}>
        <SectionHead index="03" eyebrow="Experience" title={`${job.company}, since ${job.start}`} titleId="exp-h" />
        <Grid columns={{ minWidth: 320, max: 2 }} gap={6}>
          <VStack gap={3}>
            <Heading level={3} type="display-3">
              {job.role}
            </Heading>
            <Text type="code" size="sm" color="secondary">
              {`${job.location} · ${job.start} – ${job.end}`}
            </Text>
            <Text type="body" color="secondary" textWrap="pretty" as="p">
              {job.summary}
            </Text>
          </VStack>
          <Card padding={2}>
            <List hasDividers>
              {job.highlights.map((h) => (
                <ListItem
                  key={h.slug}
                  align="first-line"
                  label={
                    <Text type="body" weight="semibold">
                      {h.name}
                    </Text>
                  }
                  description={
                    <Text type="body" color="secondary" textWrap="pretty">
                      {h.text}
                    </Text>
                  }
                  endContent={<CaseStudyButton slug={h.slug} label={`Case study: ${h.name}`} />}
                />
              ))}
            </List>
          </Card>
        </Grid>
        <Grid columns={{ minWidth: 220, max: 4 }} gap={3}>
          {props.awards.map((a) => (
            <Card key={a.title} padding={5}>
              <VStack gap={2}>
                <Icon icon={ICONS.award} color="accent" size="lg" />
                <Heading level={3}>{a.title}</Heading>
                <Text type="supporting" color="secondary" textWrap="pretty">
                  {a.detail}
                </Text>
              </VStack>
            </Card>
          ))}
        </Grid>
        <MetadataList columns="multi">
          <MetadataListItem label="Education">
            <Text type="body">{`${props.education.degree}, ${props.education.school}, ${props.education.period} · ${props.education.grade}`}</Text>
          </MetadataListItem>
          <MetadataListItem label="Certifications">
            <Text type="body">{props.certifications.join(' · ')}</Text>
          </MetadataListItem>
        </MetadataList>
      </VStack>
    </AstryxScope>
  );
}

/* -------------------------------------------------------------- Skills */

export function SkillsSection(props: { capabilities: readonly { icon: string; title: string; body: string }[]; skills: readonly { group: string; items: readonly string[] }[] }) {
  return (
    <AstryxScope>
      <VStack gap={8}>
        <SectionHead index="04" eyebrow="Capabilities & stack" title="What I build, and what I build it with" titleId="skills-h" />
        <Grid columns={{ minWidth: 280, max: 3 }} gap={3}>
          {props.capabilities.map((c) => (
            <Card key={c.title} padding={5}>
              <VStack gap={2}>
                <Icon icon={ICONS[c.icon] ?? ICONS.bot} color="accent" size="lg" />
                <Heading level={3}>{c.title}</Heading>
                <Text type="body" color="secondary" textWrap="pretty">
                  {c.body}
                </Text>
              </VStack>
            </Card>
          ))}
        </Grid>
        <Card padding={5}>
          <MetadataList columns="multi" label={{ position: 'top' }}>
            {props.skills.map((g) => (
              <MetadataListItem key={g.group} label={g.group}>
                <HStack gap={1.5} wrap="wrap">
                  {g.items.map((s) => (
                    <Token key={s} label={s} size="sm" />
                  ))}
                </HStack>
              </MetadataListItem>
            ))}
          </MetadataList>
        </Card>
      </VStack>
    </AstryxScope>
  );
}

/* ------------------------------------------------------------ Research */

export function ResearchSection({ items }: { items: { kind: string; title: string; venue?: string; year?: string | number; summary: string; related?: string }[] }) {
  return (
    <AstryxScope>
      <VStack gap={8}>
        <SectionHead index="05" eyebrow="Research" title="Papers and R&D" titleId="res-h" />
        <VStack gap={3}>
          {items.map((r) => (
            <Card key={r.title} padding={5}>
              <VStack gap={2}>
                <HStack gap={3} vAlign="center" wrap="wrap">
                  <Token label={r.kind} size="sm" color={r.kind === 'Paper' ? 'orange' : 'default'} />
                  <Text type="supporting" color="secondary">
                    {[r.venue, r.year && !String(r.venue ?? '').includes(String(r.year)) ? r.year : null].filter(Boolean).join(' · ')}
                  </Text>
                </HStack>
                <Heading level={3}>{r.title}</Heading>
                <Text type="body" color="secondary" textWrap="pretty" as="p">
                  {r.summary}
                </Text>
                {r.related && (
                  <HStack>
                    <CaseStudyButton slug={r.related} label={`Related case study: ${r.title}`} text="Related case study" />
                  </HStack>
                )}
              </VStack>
            </Card>
          ))}
        </VStack>
      </VStack>
    </AstryxScope>
  );
}

/* ------------------------------------------------------------- Contact */

export function ContactSection(props: { email: string; linkedin: string; github: string; resumeHref: string }) {
  return (
    <AstryxScope>
      <Grid columns={{ minWidth: 320, max: 2 }} gap={8}>
        <VStack gap={4}>
          <Eyebrow index="06" label="Contact" />
          <Heading level={2} type="display-2" id="contact-h" textWrap="balance">
            Working on something with AI agents? I’d like to hear about it.
          </Heading>
          <Link href={`mailto:${props.email}`} type="large" weight="medium">
            {props.email}
          </Link>
          <HStack gap={3} vAlign="center" wrap="wrap">
            <Button id="copy-email" data-email={props.email} label="Copy address" icon={<Icon icon={ICONS.copy} size="sm" />} />
            <Text type="supporting" color="secondary" role="status" aria-live="polite" data-copy-status="">
              {''}
            </Text>
          </HStack>
        </VStack>
        <VStack gap={2} justify="end">
          <List hasDividers edge="flush">
            <ListItem href={props.linkedin} target="_blank" rel="me noopener" label="LinkedIn" endContent={<Icon icon={ICONS['arrow-up-right']} size="sm" color="secondary" />} />
            <ListItem href={props.github} target="_blank" rel="me noopener" label="GitHub" endContent={<Icon icon={ICONS['arrow-up-right']} size="sm" color="secondary" />} />
            <ListItem href={props.resumeHref} label="Résumé (PDF)" endContent={<Icon icon={ICONS['file-text']} size="sm" color="secondary" />} />
          </List>
        </VStack>
      </Grid>
    </AstryxScope>
  );
}

/* ------------------------------------------------- Case study dialog */

export function DialogBar({ position, total }: { position: number; total: number }) {
  return (
    <AstryxScope>
      <HStack gap={3} hAlign="between" vAlign="center">
        <Button variant="ghost" label="All work" icon={<Icon icon={ICONS['arrow-left']} size="sm" />} data-close="" />
        <Text type="code" size="sm" color="secondary">
          {`Case study ${String(position).padStart(2, '0')} / ${total}`}
        </Text>
        <IconButton variant="ghost" label="Close case study" icon={<Icon icon={ICONS.x} size="sm" />} data-close="" />
      </HStack>
    </AstryxScope>
  );
}

export function NextCaseStudy({ id, name }: { id: string; name: string }) {
  return (
    <AstryxScope>
      <Button variant="secondary" size="lg" width="100%" label={`Next case study: ${name}`} data-open-cs={id} endContent={<Icon icon={ArrowRight} size="sm" />}>
        {`Next case study · ${name}`}
      </Button>
    </AstryxScope>
  );
}
