import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { url } from '../site.ts';

export type Page = {
  id: string;
  title: string;
  description: string;
  order: number;
  href: string;
  entry: CollectionEntry<'docs'> | CollectionEntry<'contract'>;
};

/** Every documentation page, in the order the sidebar and the doors at the end follow. */
export async function pages(): Promise<Page[]> {
  const written = (await getCollection('docs')).map((entry) => ({
    id: entry.id,
    ...entry.data,
    href: url(entry.id === 'getting-started' ? 'docs/' : `docs/${entry.id}/`),
    entry,
  }));
  const contract = {
    id: 'json-output',
    title: 'JSON output',
    description:
      'The contract of portico --json: what each command prints, what every field means, how errors look and what may change.',
    order: 9,
    href: url('docs/json-output/'),
    entry: (await getEntry('contract', 'json-output'))!,
  };
  return [...written, contract].sort((a, b) => a.order - b.order);
}
