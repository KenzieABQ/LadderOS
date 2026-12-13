import type { ComponentType } from 'react';
import type { GameState } from '../engine/types';

export interface SiteProps {
  /** Path inside the site, always starting with '/', without query. */
  path: string;
  query: Record<string, string>;
  /** Navigate: 'other.domain/path', '/path' (same site), or '?q=x'. */
  go: (url: string) => void;
  /** Signed-in username on this site for this browser session. */
  session: string | null;
  setSession: (u: string | null) => void;
  /** Domain of the site being rendered (several domains can share a component). */
  domain: string;
}

export interface SiteDef {
  domain: string;
  name: string;
  /** Favicon: background colour, foreground and a 1-2 letter mark. */
  icon: { bg: string; fg: string; mark: string };
  desc: string;
  keywords: string;
  /** Shown in Quarry results and the new-tab page. */
  searchable: boolean;
  gambling?: boolean;
  /** Extra pages listed under the main result in search. */
  pages?: { path: string; title: string; desc: string; keywords?: string }[];
  /** Hide from search until this returns true (hidden sites still load if you know the address). */
  discoverable?: (g: GameState) => boolean;
  /** Page title for a given path (used by tabs and history). */
  title?: (path: string) => string;
  component: ComponentType<SiteProps>;
}
