// Site chrome and secondary pages built from Astryx components, rendered by
// Astro to static HTML. The header's small script (Header.astro) still drives
// the theme toggle, the phone menu and scroll-spy through ids and data-*.
import { Heading, Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { TopNav, TopNavHeading, TopNavItem } from '@astryxdesign/core/TopNav';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Link } from '@astryxdesign/core/Link';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Menu, SunMoon } from 'lucide-react';
import { AstryxScope } from './AstryxScope';
import { Eyebrow, ICONS } from './parts';

interface NavLink {
  href: string;
  id: string;
  label: string;
}

export function SiteHeader(props: { homeHref: string; name: string; role: string; nav: NavLink[]; resumeHref: string }) {
  return (
    <AstryxScope>
      <TopNav
        label="Site"
        heading={<TopNavHeading logo={<Avatar name={props.name} size="sm" shape="rounded" tooltip={false} />} heading={props.name} subheading={props.role} headingHref={props.homeHref} />}
        centerContent={
          <HStack gap={0.5} id="primary-nav" aria-label="Sections">
            {props.nav.map((n) => (
              <TopNavItem key={n.id} label={n.label} href={n.href} data-section={n.id} />
            ))}
          </HStack>
        }
        endContent={
          <HStack gap={2} vAlign="center">
            <IconButton id="theme-toggle" variant="ghost" label="Switch colour theme" icon={<Icon icon={SunMoon} size="sm" />} />
            <Button id="header-resume" href={props.resumeHref} label="Résumé" />
            <IconButton id="menu-toggle" variant="ghost" label="Open menu" aria-expanded="false" aria-controls="primary-nav" icon={<Icon icon={Menu} size="sm" />} />
          </HStack>
        }
      />
    </AstryxScope>
  );
}

export function SiteFooter(props: { year: number; name: string; nav: NavLink[] }) {
  return (
    <AstryxScope>
      <HStack gap={6} hAlign="between" vAlign="center" wrap="wrap" paddingBlock={6}>
        <Text type="code" size="sm" color="secondary">{`© ${props.year} ${props.name}`}</Text>
        <HStack as="nav" aria-label="Footer" gap={4} wrap="wrap">
          {props.nav.map((n) => (
            <Link key={n.id} href={n.href} color="secondary" type="supporting">
              {n.label}
            </Link>
          ))}
        </HStack>
        <Text type="code" size="sm" color="secondary">
          Built with Astro and the Astryx design system
        </Text>
      </HStack>
    </AstryxScope>
  );
}

/* The résumé PDF keeps a proper file name when downloaded. */
const download = (name: string) => ({ download: name }) as Record<string, string>;

export function ResumeHead(props: { name: string; title: string; location: string; pdf: string }) {
  return (
    <AstryxScope>
      <HStack gap={5} hAlign="between" vAlign="end" wrap="wrap">
        <VStack gap={2}>
          <Eyebrow label="Résumé · PDF · 3 pages" />
          <Heading level={1} type="display-1">
            {props.name}
          </Heading>
          <Text type="large" weight="normal" color="secondary">{`${props.title} · ${props.location}`}</Text>
        </VStack>
        <HStack gap={2} wrap="wrap">
          <Button href={props.pdf} variant="primary" size="lg" label="Download PDF" icon={<Icon icon={ICONS.download} size="sm" />} {...download('Keyur_Hirpara_Resume.pdf')} />
          <Button href={props.pdf} target="_blank" rel="noopener" size="lg" label="Open in new tab" endContent={<Icon icon={ICONS['arrow-up-right']} size="sm" />} />
        </HStack>
      </HStack>
    </AstryxScope>
  );
}

export function ResumeFallback({ pdf }: { pdf: string }) {
  return (
    <AstryxScope>
      <Text type="supporting" color="secondary" as="p">
        If the PDF does not display here,{' '}
        <Link href={pdf} {...download('Keyur_Hirpara_Resume.pdf')}>
          download it
        </Link>
        .
      </Text>
    </AstryxScope>
  );
}

export function NotFound(props: { home: string; projects: string; contact: string }) {
  return (
    <AstryxScope>
      <EmptyState
        headingLevel={1}
        title="Nothing lives at this address."
        description="The page you asked for doesn’t exist. Everything is on the home page."
        actions={
          <HStack gap={2} wrap="wrap" hAlign="center">
            <Button href={props.home} variant="primary" label="Home" />
            <Button href={props.projects} label="Projects" />
            <Button href={props.contact} label="Contact" />
          </HStack>
        }
      />
    </AstryxScope>
  );
}
