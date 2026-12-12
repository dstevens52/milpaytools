/**
 * The color rule's shared class strings (tokens live in src/app/globals.css
 * `@theme`). Use these instead of typing the classes again, so toggles,
 * buttons and links can't drift apart.
 *
 * - ACTION_BUTTON: the ONE primary action on a screen or section (red fill).
 * - SECONDARY_BUTTON: every other button-styled link or button (white, zinc border).
 * - SIGNUP_BUTTON: email signup submit buttons (blue fill, matches the signup card).
 * - TOGGLE: selected (navy) / unselected (white, zinc border) for segmented
 *   controls and pill toggles.
 * - LINK: in-text links (link blue, underlined).
 *
 * Each string is colors only: layout, size and spacing stay at the call site.
 */

export const ACTION_BUTTON = 'bg-action text-white hover:bg-action-hover';

export const SECONDARY_BUTTON =
  'bg-white text-zinc-900 border border-zinc-300 hover:bg-zinc-50 hover:border-zinc-400';

export const SIGNUP_BUTTON = 'bg-signup text-white hover:bg-signup-hover';

export const TOGGLE = {
  selected: 'bg-selected border-selected text-white',
  unselected: 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-50',
} as const;

/** Selected/unselected classes for one toggle option. */
export function toggleClass(isSelected: boolean): string {
  return isSelected ? TOGGLE.selected : TOGGLE.unselected;
}

export const LINK = 'text-link hover:text-link-hover underline';
