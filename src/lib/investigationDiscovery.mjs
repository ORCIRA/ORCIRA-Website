// Search terms are discovery hints only. They never select a route or determine an answer.
const aliases = {
  'soc-signin': 'suspicious login unfamiliar login suspicious sign in mailbox forwarding forwarding rule',
  'workload-cloud-egress': 'workload token cloud transfer outbound connection',
  'attachment-host-tool': 'suspicious attachment file upload',
  'parallel-followup': 'parallel investigation follow up',
  'cloud-review': 'cloud change vendor audit export organization policy review Q9001 Q9002',
  'email-mailbox-rule': 'mailbox forwarding rule inbox redirect',
  'cloud-data-access': 'cloud object read data access',
  'application-agent-action': 'agent sending information agent action',
  'file-deletion': 'deleted file deletion',
};

export function normalizeQuery(value) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\bsign in\b/g, 'login');
}

export function matchesQuery(query, text, questionId = '') {
  if (!query) return true;
  if (/^q\d+$/.test(query) && questionId) return questionId.toLowerCase() === query;
  const normalized = normalizeQuery(text);
  return query.split(' ').every(word => /^q\d+$/.test(word)
    ? normalized.split(' ').includes(word) : normalized.includes(word));
}

export function questionContext(node, card, isEntry) {
  const prerequisites = (card?.resumePrerequisites || []).map(value => value.replaceAll('-', ' '));
  const stage = isEntry ? (prerequisites.length ? 'Resume' : 'Start') : 'Follow up';
  const focus = card?.focusBinding ? 'Supplied investigation focus' : card?.sourceFacet;
  return { stage, focus, prerequisites, label: node.id + ' · ' + node.label };
}

export function discoveryResources(catalog, profiles, domains) {
  const cases = catalog.scenarios.map(c => ({
    title: c.title, category: 'Worked case', url: '/investigations/' + c.id + '/',
    domains: c.domains, text: [c.title, c.description, ...c.domains, aliases[c.id]].join(' '),
  }));
  const contexts = Object.entries(profiles.profiles).map(([id, p]) => {
    const entryId = domains[p.domain].entry;
    return { title: p.title + ' · ' + id + (entryId ? ':' + entryId : ''), category: 'Event profile ' + profiles.version,
      url: '/graphs/profiles/' + id + '/', domains: [p.domain],
      text: [id, entryId, p.domain, p.title, p.proposition, aliases[id]].join(' ') };
  });
  return [...cases, ...contexts];
}
