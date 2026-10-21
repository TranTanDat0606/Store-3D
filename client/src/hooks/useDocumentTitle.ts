import { useEffect } from 'react'

/**
 * Per-page `<title>` (3D RUBY brand identity).
 *
 * Format: `<Page title> | 3D RUBY` — brand suffix casing taken verbatim from
 * the static default in `client/index.html` (`3D RUBY - Mô hình Gundam & Mecha High-Tech`);
 * the static title stays as-is for the initial HTML load.
 *
 * No unmount restore on purpose: in this SPA every route renders a page that
 * sets its own title, so restoring the pre-mount value would only reintroduce
 * stale titles (the old page's title) during route transitions.
 */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} | 3D RUBY` : '3D RUBY - Mô hình Gundam & Mecha High-Tech'
  }, [title])
}
