import { getCollection } from 'astro:content';
import { EXTERNAL } from '../config/site';
import { allItems, type Item } from './content';
import { isPublished } from './publish';

export type ActivityItem =
  | Pick<Item, 'key' | 'kind' | 'title' | 'date' | 'href' | 'external'>
  | { kind: 'drip'; title: string; date: Date; href: string };

const editionDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

export async function publishingActivity(): Promise<ActivityItem[]> {
  const [items, drips] = await Promise.all([allItems(), getCollection('drips')]);
  const activity: ActivityItem[] = [...items];
  const now = new Date();

  for (const { id } of drips) {
    const slug = id.replace(/\/index$/, '');
    const date = new Date(slug);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== slug) {
      throw new Error(`Invalid .NET Drip issue ID "${id}". Expected a YYYY-MM-DD archive date.`);
    }
    if (!isPublished(date, now)) continue;

    activity.push({
      kind: 'drip',
      title: `The .NET Drip: ${editionDate.format(date)}`,
      date,
      href: new URL(`/archive/${slug}/`, EXTERNAL.drip).href
    });
  }

  return activity.sort((a, b) => b.date.getTime() - a.date.getTime());
}
