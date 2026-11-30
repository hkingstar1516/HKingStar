// The projects library on the home page, built from Astryx's "Content - Card
// Grid" (library) template: a search field, category toggles and a card grid.
// Each card shows the project's live system diagram (src/lib/art.mjs) and
// opens its case study dialog; the dialogs stay in index.astro.
import { useEffect, useMemo, useState } from 'react';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { ToggleButton, ToggleButtonGroup } from '@astryxdesign/core/ToggleButton';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Section } from '@astryxdesign/core/Section';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { Divider } from '@astryxdesign/core/Divider';
import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden';
import { art, renderArt } from '../../lib/art.mjs';
import { AstryxRoot } from './AstryxScope';
import { statusToken, type StatusKey } from './status';

export interface LibraryProject {
  id: string;
  codename?: string;
  title: string;
  summary: string;
  category: string;
  tags: string[];
  status: StatusKey;
  stack: string[];
  group: 'built' | 'design';
  size: 'l' | 'c';
}

interface Props {
  projects: LibraryProject[];
  filters: string[];
}

const ALL = 'all';

/** Opens the case study dialog; index.astro listens for this event. */
function openCaseStudy(id: string, trigger: EventTarget | null) {
  window.dispatchEvent(new CustomEvent('cs:open', { detail: { id, trigger } }));
}

function ProjectCardX({ p }: { p: LibraryProject }) {
  const svg = useMemo(() => {
    const spec = (art as Record<string, object>)[p.id];
    return spec ? renderArt(spec, { uid: `lib-${p.id}`, fit: 'meet' }) : '';
  }, [p.id]);
  const st = statusToken(p.status);
  const name = p.codename ? `${p.codename} ${p.title}` : p.title;
  return (
    <ClickableCard label={name} padding={0} onClick={(e) => openCaseStudy(p.id, e.currentTarget)}>
      <AspectRatio ratio={480 / 270} fit="contain">
        <figure dangerouslySetInnerHTML={{ __html: svg }} />
      </AspectRatio>
      <Divider />
      <Section variant="transparent" padding={p.size === 'l' ? 6 : 5}>
        <VStack gap={3}>
          <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
            <Text type="label" size="sm" color="secondary">
              {p.category}
            </Text>
            <Token label={st.label} size="sm" color={st.color} description={st.meaning} />
          </HStack>
          <VStack gap={1}>
            <Heading level={3} type={p.size === 'l' ? 'display-3' : undefined}>
              {p.codename ?? p.title}
            </Heading>
            {p.codename && (
              <Text type="body" size="sm" color="secondary">
                {p.title}
              </Text>
            )}
          </VStack>
          {p.size === 'l' && (
            <Text type="body" size="sm" color="secondary" maxLines={3} hasTruncateTooltip={false}>
              {p.summary}
            </Text>
          )}
          <HStack gap={1.5} wrap="wrap">
            {p.stack.slice(0, 3).map((s) => (
              <Token key={s} label={s} size="sm" />
            ))}
          </HStack>
        </VStack>
      </Section>
    </ClickableCard>
  );
}

function matches(p: LibraryProject, filter: string, q: string) {
  if (filter !== ALL && p.category !== filter && !p.tags.includes(filter)) return false;
  if (!q) return true;
  const hay = [p.codename, p.title, p.summary, p.category, ...p.tags, ...p.stack].join(' ').toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

export default function ProjectLibrary({ projects, filters }: Props) {
  const [filter, setFilter] = useState<string>(ALL);
  const [search, setSearch] = useState('');
  const options = useMemo(
    () => [{ value: ALL, label: `All · ${projects.length}` }, ...filters.map((f) => ({ value: f, label: f }))],
    [filters, projects.length],
  );

  const shown = useMemo(() => projects.filter((p) => matches(p, filter, search.trim())), [projects, filter, search]);
  const featured = shown.filter((p) => p.group === 'built' && p.size === 'l');
  const more = shown.filter((p) => p.group === 'built' && p.size === 'c');
  const designed = shown.filter((p) => p.group === 'design');

  // Newly mounted diagrams join the on-screen-only motion in motion.ts.
  useEffect(() => {
    window.dispatchEvent(new Event('art:scan'));
  }, [shown]);

  const reset = () => {
    setFilter(ALL);
    setSearch('');
  };

  // The Theme wrapper is display: contents (no box), so an outer stack gives
  // Astro's client:visible observer something on screen to watch.
  return (
    <VStack>
      <AstryxRoot>
        <VStack gap={8}>
          <VStack gap={4}>
            <TextInput
              type="search"
              label="Search projects"
              isLabelHidden
              placeholder="Search by name, problem or technology, e.g. MCP, Neo4j, one GPU"
              value={search}
              onChange={setSearch}
              startIcon="search"
              hasClear
              size="lg"
              enterKeyHint="search"
            />
            <ToggleButtonGroup label="Filter projects" value={filter} onChange={(v) => setFilter(typeof v === 'string' ? v : ALL)}>
              <HStack gap={1.5} wrap="wrap">
                {options.map((o) => (
                  <ToggleButton key={o.value} value={o.value} label={o.label} />
                ))}
              </HStack>
            </ToggleButtonGroup>
            <HStack gap={2} vAlign="center">
              <Text type="supporting" color="secondary">
                {shown.length === projects.length ? `Showing all ${projects.length} projects` : `Showing ${shown.length} of ${projects.length} projects`}
              </Text>
              {shown.length !== projects.length && <Button label="Show all" variant="ghost" size="sm" onClick={reset} />}
            </HStack>
            <VisuallyHidden as="p">
              <output aria-live="polite">{`${shown.length} project${shown.length === 1 ? '' : 's'} shown`}</output>
            </VisuallyHidden>
          </VStack>

          {shown.length === 0 && (
            <Center padding={8}>
              <VStack gap={3} hAlign="center">
                <Text type="body" color="secondary">
                  No project matches that. Try a technology such as “RAG” or “Kubernetes”.
                </Text>
                <Button label="Clear search and filters" onClick={reset} />
              </VStack>
            </Center>
          )}

          {(featured.length > 0 || more.length > 0) && (
            <VStack gap={4}>
              {featured.length > 0 && (
                <Grid columns={{ minWidth: 340, max: 2 }} gap={4}>
                  {featured.map((p) => (
                    <ProjectCardX key={p.id} p={p} />
                  ))}
                </Grid>
              )}
              {more.length > 0 && (
                <Grid columns={{ minWidth: 280, max: 3 }} gap={4}>
                  {more.map((p) => (
                    <ProjectCardX key={p.id} p={p} />
                  ))}
                </Grid>
              )}
            </VStack>
          )}

          {designed.length > 0 && (
            <VStack gap={4}>
              <Divider />
              <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
                <Heading level={3}>Platform architecture</Heading>
                <Text type="label" size="sm" color="secondary">
                  Fully designed, not built yet
                </Text>
              </HStack>
              <Grid columns={{ minWidth: 280, max: 3 }} gap={4}>
                {designed.map((p) => (
                  <ProjectCardX key={p.id} p={p} />
                ))}
              </Grid>
            </VStack>
          )}
        </VStack>
      </AstryxRoot>
    </VStack>
  );
}
