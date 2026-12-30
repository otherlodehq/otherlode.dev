import { getCollection, type CollectionEntry } from 'astro:content';

/** Returns every blog post, newest first. */
export async function loadPosts(): Promise<CollectionEntry<'blog'>[]> {
  const posts = await getCollection('blog');
  return posts.sort((a, b) => b.data.published.getTime() - a.data.published.getTime());
}

/** Returns the URL path of a post. */
export function postHref(post: CollectionEntry<'blog'>): string {
  return `/blog/${post.id}`;
}

/** Formats a post's date, such as 30 December 2026. */
export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
