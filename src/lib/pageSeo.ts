const CANONICAL_ORIGIN = 'https://alsafwa-platform.alsafwa-platform.workers.dev';

export interface PageSeoConfig {
  title: string;
  description: string;
  path: string;
}

function upsertMetaProperty(property: string, content: string) {
  let el = document.querySelector('meta[property="' + property + '"]');
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('property', property);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertMetaName(name: string, content: string) {
  let el = document.querySelector('meta[name="' + name + '"]');
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applyPageSeo({ title, description, path }: PageSeoConfig) {
  const normalizedPath = path.startsWith('/') ? path : '/' + path;
  const fullUrl = CANONICAL_ORIGIN + (normalizedPath === '/' ? '/' : normalizedPath);
  document.title = title;
  upsertCanonical(fullUrl);
  upsertMetaProperty('og:url', fullUrl);
  upsertMetaProperty('og:title', title);
  upsertMetaProperty('og:description', description);
  upsertMetaName('description', description);
}
