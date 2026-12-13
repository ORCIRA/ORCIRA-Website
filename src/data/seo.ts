export interface RouteSeo {
  title: string;
  description: string;
  canonicalPath: string;
  ogType?: 'website' | 'article';
  noindex?: boolean;
}

export const seo = {
  home: {
    title: 'ORCIRA | Proposed Standard for Cyber Investigations',
    description: 'Follow a cyber investigation from the first question to handoff. ORCIRA helps people and agents reuse procedures and record the evidence behind each decision.',
    canonicalPath: '/',
    ogType: 'website',
  },
  start: {
    title: 'ORCIRA in five minutes | ORCIRA',
    description: 'A suspicious sign-in investigation explains ORCIRA: shared questions, evidence, human and agent assessments, vendor checks, company policy, and a reviewable handoff.',
    canonicalPath: '/start/',
    ogType: 'article',
  },
  review: {
    title: 'Technical review | ORCIRA',
    description: 'Pinned Core source, artifact manifest, reference cases, evaluation baseline, and technical finding forms.',
    canonicalPath: '/review/',
    ogType: 'article',
  },
  implement: {
    title: 'Implementation guide | ORCIRA',
    description: 'Browser and command-line quick starts, investigation bundles, integration roles, and vendor and organization graph resources.',
    canonicalPath: '/implement/',
    ogType: 'article',
  },
  standards: {
    title: 'Standards relationships | ORCIRA',
    description: 'Proposed relationships with ATT&CK, D3FEND, ATLAS, CASE/UCO, STIX, Attack Flow, CACAO, and OCSF.',
    canonicalPath: '/standards/',
    ogType: 'article',
  },
  docs: {
    title: 'Resources | ORCIRA',
    description: 'The complete directory of ORCIRA specifications, tools, graph resources, downloads, implementation guides, and project information.',
    canonicalPath: '/docs/',
    ogType: 'article',
  },
  conformance: {
    title: 'Validation | ORCIRA',
    description: 'Reference validation scope, result meanings, supported implementation roles, and reproducible exchange reports.',
    canonicalPath: '/conformance/',
    ogType: 'article',
  },
  governance: {
    title: 'Governance | ORCIRA',
    description: 'Current ORCIRA stewardship, proposed public governance, review handling, conflicts, and decision records.',
    canonicalPath: '/governance/',
    ogType: 'article',
  },
  contribute: {
    title: 'Contributions | ORCIRA',
    description: 'Question reviews, vendor and organization graphs, implementation reports, standards mappings, and technical proposals.',
    canonicalPath: '/contribute/',
    ogType: 'article',
  },
  about: {
    title: 'About ORCIRA',
    description: 'ORCIRA (or-SEER-uh) stands for Open Reference for Cyber Investigations and Reproducible Analysis. Learn how the framework works and who maintains it.',
    canonicalPath: '/about/',
    ogType: 'article',
  },
  aiReliability: {
    title: 'Human and agent investigations | ORCIRA',
    description: 'The common record model for attribution, questions, evidence, assessments, decisions, and revisions across human and agent teams.',
    canonicalPath: '/ai-reliability/',
    ogType: 'article',
  },
  metrics: {
    title: 'Historical graph metrics | ORCIRA',
    description: 'Structural counts, route diagnostics, calculated scores, and check history for published ORCIRA graph releases.',
    canonicalPath: '/metrics/',
    ogType: 'article',
  },
  schemas: {
    title: 'JSON Schemas | ORCIRA',
    description: 'Versioned JSON Schemas for Core bundles, definitions, and records, plus the published graph format.',
    canonicalPath: '/schemas/',
    ogType: 'article',
  },
  graphs: {
    title: 'Investigation atlas | ORCIRA',
    description: 'Working and published public graphs, question evidence criteria, routes, 3D views, and example investigations.',
    canonicalPath: '/graphs/',
    ogType: 'article',
  },
  extensions: {
    title: 'Vendor & organization graphs | ORCIRA',
    description: 'Layer responsibilities, product and policy graphs, a working cloud example, downloadable layer files, and Core extension formats.',
    canonicalPath: '/extensions/',
    ogType: 'article',
  },
  studio: {
    title: 'Graph Studio | ORCIRA',
    description: 'Graph and layer import, combination, and export for the published ORCIRA graph format, including vendor and organization examples.',
    canonicalPath: '/studio/',
    ogType: 'article',
  },
  investigationLab: {
    title: 'Investigation Lab | ORCIRA',
    description: 'Local inspection, validation, recorded-path replay, and import/export of Core investigation bundles.',
    canonicalPath: '/investigation-lab/',
    ogType: 'article',
  },
  offline: {
    title: 'Connection unavailable | ORCIRA',
    description: 'Access to previously cached ORCIRA resources when a connection is unavailable.',
    canonicalPath: '/offline/',
    ogType: 'website',
    noindex: true,
  },
  notFound: {
    title: 'Page not found | ORCIRA',
    description: 'Resource directory and implementation links for an unavailable ORCIRA page.',
    canonicalPath: '/404',
    ogType: 'website',
    noindex: true,
  },
} as const;

export function absoluteUrl(siteUrl: string, path: string): string {
  return new URL(path, siteUrl).toString();
}

export function organizationJsonLd(siteUrl: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'ORCIRA',
    url: absoluteUrl(siteUrl, '/'),
    sameAs: ['https://github.com/ORCIRA/ORCIRA-Framework'],
  };
}
