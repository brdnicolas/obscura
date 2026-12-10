import { createLucideIcon } from 'lucide-react';

/*
 * Custom icons drawn on lucide's 24px grid (2px stroke, round caps) so they sit
 * next to lucide icons without looking foreign.
 */

const sparkle = 'M12 7.2l.85 1.6 1.6.85-1.6.85-.85 1.6-.85-1.6-1.6-.85 1.6-.85z';

/** A single instant photo: square picture, thicker bottom border. */
export const Polaroid = createLucideIcon('polaroid', [
  ['rect', { x: '4', y: '2', width: '16', height: '20', rx: '2', key: 'frame' }],
  ['rect', { x: '7', y: '5', width: '10', height: '10', rx: '1', key: 'photo' }],
]);

/** An instant photo slightly tilted, like one pulled from a shoebox. */
export const PolaroidTilted = createLucideIcon('polaroid-tilted', [
  [
    'rect',
    { x: '5', y: '2.5', width: '14', height: '19', rx: '2', transform: 'rotate(8 12 12)', key: 'frame' },
  ],
  [
    'rect',
    { x: '7.5', y: '5', width: '9', height: '9.5', rx: '1', transform: 'rotate(8 12 12)', key: 'photo' },
  ],
]);

/** Two instant photos stacked. */
export const PolaroidStack = createLucideIcon('polaroid-stack', [
  ['rect', { x: '7', y: '2', width: '14', height: '17', rx: '2', key: 'frame' }],
  ['rect', { x: '9.5', y: '4.5', width: '9', height: '8.5', rx: '1', key: 'photo' }],
  ['path', { d: 'M4 6v13a3 3 0 0 0 3 3h10', key: 'back' }],
]);

/** An instant photo with a sparkle: a memory surfaced for you. */
export const PolaroidSparkle = createLucideIcon('polaroid-sparkle', [
  ['rect', { x: '4', y: '2', width: '16', height: '20', rx: '2', key: 'frame' }],
  ['rect', { x: '7', y: '5', width: '10', height: '10', rx: '1', key: 'photo' }],
  ['path', { d: sparkle, key: 'sparkle' }],
]);
