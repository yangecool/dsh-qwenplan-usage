/**
 * Small stroke icons shared by the usage page, settings page, and key card.
 * Shapes follow the 24px monochrome set used by the plugin design.
 */

// Qwen wordmark proportions, with the glint offset above the flat-cut tail
// so the two shapes stay separate at the 16px size of DSH's model glyph.
export const compactPlanMask = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <path fill-rule="evenodd" d="
    M16.4 .4C25.4 .4 31.3 6.9 31.3 15.4C31.3 24.3 24.7 31 15.7 31C6.9 31 .7 24.9 .7 15.9C.7 7.2 7.5 .4 16.4 .4Z
    M16.4 4.55C10.05 4.55 5.15 9.4 5.15 15.9S9.5 26.9 15.7 26.9C22.3 26.9 26.85 22.1 26.85 15.4C26.85 9.1 22.6 4.55 16.4 4.55Z"/>
  <path d="M14.25 20.3H19.15L29.75 31.6H24.75Z"/>
  <path d="M15.2 8.9Q15.5 7.8 15.9 8.9C16.8 11.9 17.5 12.6 21 13.55Q22.1 13.9 21 14.25
    C17.5 15.2 16.8 15.9 15.9 18.9Q15.55 20 15.2 18.9C14.3 15.9 13.6 15.2 10.1 14.25
    Q9 13.9 10.1 13.55C13.6 12.6 14.3 11.9 15.2 8.9Z"/>
</svg>`);

const ICONS = {
  pie: [
    ['path', { d: 'M20.9 13A9 9 0 1 1 11 3.1V13z' }],
    ['path', { d: 'M14.5 2.4a8.7 8.7 0 0 1 7.1 7.1h-7.1z' }],
  ],
  sliders: [
    ['path', { d: 'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h4m4 0h10' }],
    ['circle', { cx: '9', cy: '6', r: '2' }],
    ['circle', { cx: '16', cy: '12', r: '2' }],
    ['circle', { cx: '9', cy: '18', r: '2' }],
  ],
  reload: [
    ['path', { d: 'M20.5 10a8.7 8.7 0 0 0-15-4L3 8.5M3 3v5.5h5.5M3.5 14a8.7 8.7 0 0 0 15 4l2.5-2.5M21 21v-5.5h-5.5' }],
  ],
  exit: [
    ['path', { d: 'M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m6-13 5 5-5 5M9 12h12' }],
  ],
  shield: [
    ['path', { d: 'M12 2 3.7 5.4v5.1c0 5.2 3.5 9.1 8.3 11.5 4.8-2.4 8.3-6.3 8.3-11.5V5.4z' }],
    ['path', { d: 'm8.6 12 2.3 2.3 4.7-5' }],
  ],
  bars: [
    ['rect', { x: '3', y: '12', width: '4', height: '9', rx: '1.3' }],
    ['rect', { x: '10', y: '3', width: '4', height: '18', rx: '1.3' }],
    ['rect', { x: '17', y: '8', width: '4', height: '13', rx: '1.3' }],
  ],
  server: [
    ['rect', { x: '2.5', y: '3', width: '19', height: '7', rx: '2.2' }],
    ['rect', { x: '2.5', y: '14', width: '19', height: '7', rx: '2.2' }],
    ['path', { d: 'M6.5 6.5h.3m-.3 11h.3m4.7-11h6m-6 11h6' }],
  ],
  stack: [
    ['path', { d: 'm12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5' }],
  ],
  plus: [
    ['path', { d: 'M4 12h16M12 4v16' }],
  ],
  down: [
    ['path', { d: 'm6 9 6 6 6-6' }],
  ],
  pencil: [
    ['path', { d: 'm4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4' }],
  ],
  'close-x': [
    ['path', { d: 'M6 6l12 12M6 18 18 6' }],
  ],
  eye: [
    ['path', { d: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z' }],
    ['circle', { cx: '12', cy: '12', r: '3' }],
  ],
  spark: [
    ['path', { d: 'M9 4c.4 6 2 7.7 8 8-6 .5-7.6 2-8 8-.5-6-2-7.5-8-8 6-.3 7.5-2 8-8Zm10-3v6m-3-3h6m-3 13v4m-2-2h4' }],
  ],
  tick: [
    ['path', { d: 'm5 12 4.5 4.5L19 7' }],
  ],
  search: [
    ['circle', { cx: '10.5', cy: '10.5', r: '7.3' }],
    ['path', { d: 'm16 16 5 5' }],
  ],
  flash: [
    ['path', { d: 'm13.5 2-10 12h7L10 22l10.5-12.5h-7.6z' }],
  ],
  pulse: [
    ['path', { d: 'M2 12h5l3.5-9 4 18 3-9H22' }],
  ],
};

export function createIcon(react) {
  return function Icon({ name, className = '' }) {
    const parts = ICONS[name] ?? [];
    return react.createElement(
      'svg',
      {
        className: `qpu-icon${className === '' ? '' : ` ${className}`}`,
        viewBox: '0 0 24 24',
        'aria-hidden': 'true',
        focusable: 'false',
      },
      ...parts.map(([tag, attrs], index) => react.createElement(tag, { key: index, ...attrs })),
    );
  };
}
