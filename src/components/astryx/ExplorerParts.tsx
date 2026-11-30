// Astryx parts for the AI Explorer and the live labs inside case studies.
// Static HTML from Astro: the labs' own scripts find these controls by their
// data-* attributes, exactly as they found the old buttons.
import type { ReactNode } from 'react';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Info } from 'lucide-react';
import { AstryxScope } from './AstryxScope';
import { Eyebrow } from './parts';

/** "What is real here" note under a lab's heading. */
function Note({ children }: { children: ReactNode }) {
  return (
    <Card variant="muted" padding={3}>
      <HStack gap={2} vAlign="start">
        <Icon icon={Info} size="sm" color="secondary" />
        <Text type="supporting" color="secondary" textWrap="pretty">
          {children}
        </Text>
      </HStack>
    </Card>
  );
}

/** Heading of one explorer section or case-study block, with an optional note and extra content (links, code). */
export function XHead(props: { index?: string; eyebrow: string; title?: string; titleId?: string; note?: string; level?: 2 | 3; children?: ReactNode }) {
  return (
    <AstryxScope>
      <VStack gap={3}>
        <Eyebrow index={props.index} label={props.eyebrow} />
        {props.title && (
          <Heading level={props.level ?? 2} type={props.level === 3 ? 'display-3' : 'display-2'} id={props.titleId} textWrap="balance">
            {props.title}
          </Heading>
        )}
        {props.note && <Note>{props.note}</Note>}
        {props.children}
      </VStack>
    </AstryxScope>
  );
}

/** The explorer's page heading with its jump links. */
export function XPageHead(props: { title: string; lead: string; sections: [string, string][] }) {
  return (
    <AstryxScope>
      <VStack gap={5}>
        <Eyebrow index="AI" label="Explorer" />
        <Heading level={1} type="display-1" textWrap="balance">
          {props.title}
        </Heading>
        <Text type="large" weight="normal" color="secondary" textWrap="pretty" as="p">
          {props.lead}
        </Text>
        <HStack as="nav" aria-label="Explorer sections" gap={1} wrap="wrap">
          {props.sections.map(([id, label], i) => (
            <Button key={id} href={`#${id}`} variant="ghost" size="sm" label={`${String(i + 1).padStart(2, '0')} ${label}`} />
          ))}
        </HStack>
      </VStack>
    </AstryxScope>
  );
}

/**
 * A lab control. Extra props (data-nn="train", aria-pressed, …) land on the
 * <button>, so each lab's script drives it unchanged.
 */
export function XButton({ label, variant = 'secondary', text, ...rest }: { label: string; variant?: 'primary' | 'secondary' | 'ghost'; text?: string; [data: `data-${string}`]: string | number | undefined; 'aria-pressed'?: 'true' | 'false' }) {
  return (
    <AstryxScope>
      <Button label={label} variant={variant} {...rest}>
        {text}
      </Button>
    </AstryxScope>
  );
}
