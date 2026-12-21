export const GITHUB_PREVIEW = '/designs/github';
export const GITHUB_ACTIVITY = '/#publishing-activity';
export const GITHUB_THEME_KEY = 'bbb-github-preview-theme';
export const GITHUB_BLOG_SAMPLE = 'field-unlocked-in-c-14-property-logic-without-the-boilerplate';

export function isGitHubPreview(pathname: string): boolean {
  return pathname === GITHUB_PREVIEW || pathname.startsWith(`${GITHUB_PREVIEW}/`);
}

export function githubPreviewHref(href: string): string {
  return href.startsWith('/') && !href.startsWith('//') && !isGitHubPreview(href)
    ? `${GITHUB_PREVIEW}${href}`
    : href;
}

export function siteHref(href: string, pathname: string): string {
  return isGitHubPreview(pathname) ? githubPreviewHref(href) : href;
}
