// Case study sections built from Astryx components. Astro renders them to
// static HTML (no client directive), so they cost no JavaScript; the live labs
// around them (data path, MCP, A-MEM, lifecycle, graphs) stay as they are.
import { Card } from '@astryxdesign/core/Card';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Cpu, Database, Layers } from 'lucide-react';
import { AstryxScope } from './AstryxScope';
import { MetricGrid, type MetricItem } from './parts';
import { statusToken, type StatusKey } from './status';

const n2 = (i: number) => String(i + 1).padStart(2, '0');

/** Numbered rows: the number in accent mono, the text wrapping in full. */
function Steps({ items, mark, isMuted }: { items: string[]; mark?: (i: number) => string; isMuted?: boolean }) {
  return (
    <List density="compact" hasDividers edge="flush">
      {items.map((t, i) => (
        <ListItem
          key={i}
          align="first-line"
          startContent={
            <Text type="code" size="sm" color={isMuted ? 'secondary' : 'accent'}>
              {mark ? mark(i) : n2(i)}
            </Text>
          }
          label={
            <Text type="body" textWrap="pretty">
              {t}
            </Text>
          }
        />
      ))}
    </List>
  );
}

function Labelled({ label, children, isAccent }: { label: string; children: string; isAccent?: boolean }) {
  return (
    <VStack gap={2}>
      <Text type="label" size="sm" color={isAccent ? 'accent' : 'secondary'}>
        {label}
      </Text>
      <Text type="body" textWrap="pretty">
        {children}
      </Text>
    </VStack>
  );
}

export function CsHeader(props: {
  titleId: string;
  category: string;
  client?: string;
  status: StatusKey;
  codename?: string;
  title: string;
  summary: string;
  stack: string[];
  liveHref?: string;
}) {
  const st = statusToken(props.status);
  return (
    <AstryxScope>
      <VStack gap={4}>
        <HStack gap={3} vAlign="center" wrap="wrap">
          <Text type="label" size="sm" color="secondary">
            {props.category}
            {props.client ? ` · ${props.client}` : ''}
          </Text>
          <Token label={st.label} size="sm" color={st.color} description={st.meaning} />
        </HStack>
        <Heading level={2} type="display-1" id={props.titleId}>
          {props.codename ?? props.title}
          {props.codename && (
            <>
              {' '}
              <Text type="large" color="secondary" display="block" weight="normal">
                {props.title}
              </Text>
            </>
          )}
        </Heading>
        <Text type="large" weight="normal" color="secondary" textWrap="pretty" as="p">
          {props.summary}
        </Text>
        <HStack gap={1.5} wrap="wrap">
          {props.stack.map((s) => (
            <Token key={s} label={s} size="sm" />
          ))}
        </HStack>
        {props.liveHref && (
          <HStack>
            <Button href={props.liveHref} variant="primary" label="Watch A-MEM run live below: notes, links, evolution and search" />
          </HStack>
        )}
      </VStack>
    </AstryxScope>
  );
}

export function CsMetrics({ metrics }: { metrics: MetricItem[] }) {
  return (
    <AstryxScope>
      <MetricGrid metrics={metrics} />
    </AstryxScope>
  );
}

export function CsStory({
  story,
}: {
  story: {
    who: string;
    situation: string;
    problem: string;
    how: string[];
    example?: string;
    result: string;
  };
}) {
  return (
    <AstryxScope>
      <VStack gap={3}>
        <Grid columns={{ minWidth: 240, max: 3 }} gap={3}>
          <Card padding={5}>
            <Labelled label="Who it’s for">{story.who}</Labelled>
          </Card>
          <Card padding={5}>
            <Labelled label="The situation">{story.situation}</Labelled>
          </Card>
          <Card padding={5}>
            <Labelled label="What was going wrong">{story.problem}</Labelled>
          </Card>
        </Grid>
        <Card padding={5}>
          <VStack gap={2}>
            <Text type="label" size="sm" color="secondary">
              How it works, step by step
            </Text>
            <Steps items={story.how} />
          </VStack>
        </Card>
        <Grid columns={{ minWidth: 280, max: 2 }} gap={3}>
          {story.example && (
            <Card padding={5} variant="muted">
              <Labelled label="An example">{story.example}</Labelled>
            </Card>
          )}
          <Card padding={5}>
            <Labelled label="What changed" isAccent>
              {story.result}
            </Labelled>
          </Card>
        </Grid>
      </VStack>
    </AstryxScope>
  );
}

export function CsProblemSolution(props: { problem: string; constraints: string[]; built: string[]; isDesign: boolean }) {
  return (
    <AstryxScope>
      <Grid columns={{ minWidth: 320, max: 2 }} gap={3}>
        <Card padding={6}>
          <VStack gap={4}>
            <Labelled label="The problem">{props.problem}</Labelled>
            {props.constraints.length > 0 && (
              <VStack gap={1}>
                <Text type="label" size="sm" color="secondary">
                  Constraints
                </Text>
                <Steps items={props.constraints} mark={() => '—'} isMuted />
              </VStack>
            )}
          </VStack>
        </Card>
        <Card padding={6}>
          <VStack gap={2}>
            <Text type="label" size="sm" color="accent">
              {props.isDesign ? 'What I designed' : 'What I built'}
            </Text>
            <Steps items={props.built} />
          </VStack>
        </Card>
      </Grid>
    </AstryxScope>
  );
}

export function CsDecisions({ decisions }: { decisions: { title: string; body: string }[] }) {
  return (
    <AstryxScope>
      <Grid columns={{ minWidth: 300, max: 2 }} gap={3}>
        {decisions.map((d) => (
          <Card key={d.title} padding={5}>
            <VStack gap={2}>
              <Heading level={4}>{d.title}</Heading>
              <Text type="body" color="secondary" textWrap="pretty">
                {d.body}
              </Text>
            </VStack>
          </Card>
        ))}
      </Grid>
    </AstryxScope>
  );
}

export function CsBoundary({ boundary, next, isDesign }: { boundary?: string; next?: string; isDesign: boolean }) {
  return (
    <AstryxScope>
      <Grid columns={{ minWidth: 300, max: 2 }} gap={3}>
        {boundary && (
          <Card padding={5} variant="muted">
            <Labelled label="Safety boundary">{boundary}</Labelled>
          </Card>
        )}
        {next && (
          <Card padding={5} variant="muted">
            <Labelled label={isDesign ? 'Status' : 'Next'} isAccent>
              {next}
            </Labelled>
          </Card>
        )}
      </Grid>
    </AstryxScope>
  );
}

/** A short labelled note under a flow diagram, e.g. what happens if a step fails. */
export function CsCallout({ label, text }: { label: string; text: string }) {
  return (
    <AstryxScope>
      <Card padding={5} variant="muted">
        <Labelled label={label} isAccent>
          {text}
        </Labelled>
      </Card>
    </AstryxScope>
  );
}

/** Data stores, tool families or models of one project, as a grid of small cards. */
export function InfoGrid({ caption, items, kind }: { caption: string; items: { name: string; tech: string; note: string }[]; kind: 'data' | 'tools' | 'models' }) {
  const glyph = kind === 'data' ? Database : kind === 'tools' ? Layers : Cpu;
  return (
    <AstryxScope>
      <VStack gap={3}>
        <Grid columns={{ minWidth: 250, max: 4 }} gap={3}>
          {items.map((it) => (
            <Card key={it.name} padding={4}>
              <HStack gap={3} vAlign="start">
                <Icon icon={glyph} color="accent" size="lg" />
                <VStack gap={1}>
                  <Text type="body" weight="semibold">
                    {it.name}
                  </Text>
                  <Text type="code" size="sm" color="secondary">
                    {it.tech}
                  </Text>
                  <Text type="supporting" color="secondary" textWrap="pretty">
                    {it.note}
                  </Text>
                </VStack>
              </HStack>
            </Card>
          ))}
        </Grid>
        <Text type="supporting" color="secondary">
          {caption}
        </Text>
      </VStack>
    </AstryxScope>
  );
}
