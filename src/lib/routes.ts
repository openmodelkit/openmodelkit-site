// One table maps every repository document that is a page to its route.
// Links between documents are rewritten through it; anything else in the
// repository links to GitHub.

export const GITHUB = 'https://github.com/openmodelkit/openmodelkit';
export const HUGGING_FACE = 'https://huggingface.co/openmodelkit';
export const SITE = 'https://openmodelkit.org';

export const ROUTES: Record<string, string> = {
  'README.md': '/',
  'docs/cli.md': '/docs/cli',
  'docs/cli-json.md': '/docs/json',
  'docs/prior-art.md': '/docs/prior-art',
  'spec/omk-0.1.md': '/spec',
  'spec/conformance/README.md': '/spec/conformance',
  'spec/test/README.md': '/spec/test',
  'CONTRIBUTING.md': '/contributing',
  'SECURITY.md': '/security',
  'MAINTAINERS.md': '/maintainers',
  LICENSE: '/license',
  NOTICE: '/license',
};

/** The markdown documents the content collection loads. */
export const SOURCES = Object.keys(ROUTES).filter((p) => p.endsWith('.md'));

/** Every route the site builds, for the sitemap. */
export const ALL_ROUTES = [...new Set(Object.values(ROUTES))];

/** A folder whose README is a page links to that page. */
export function routeFor(repoPath: string): string | undefined {
  const clean = repoPath.replace(/\/$/, '');
  return ROUTES[clean] ?? ROUTES[`${clean}/README.md`];
}
