const toRule = (entry: string): string | RegExp => {
  if (!entry.includes('*')) return entry;

  // `*` stands for one hostname label fragment, so it never matches a dot
  const pattern = entry
    .split('*')
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('[a-z0-9-]+');

  return new RegExp(`^${pattern}$`);
};

export const getCorsOrigin = (
  raw: string | undefined,
): '*' | (string | RegExp)[] => {
  const entries = (raw ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  return entries.length ? entries.map(toRule) : '*';
};
