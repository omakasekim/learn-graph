import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { browser, open, sharedState, shareLink } from './support/page';
import { CURRICULUM_TRACKS } from '../src/core/learnGraphEngine';

const [firstNode, secondNode, thirdNode] = CURRICULUM_TRACKS[0].nodes;

const KEY = 'learn-graph-mastery-v1';
let page: Awaited<ReturnType<typeof open>>;
beforeEach(() => { browser.stored = {}; browser.shown = { width: 1050, height: 580 }; });
afterEach(() => page.close());

const graph = () => page.box.all((e: any) => e.attributes.transform?.startsWith('translate') && e.attributes.transform.includes('scale'))[0];
const placed = () => /translate\((-?[\d.]+)[ ,]+(-?[\d.]+)\) scale\(([\d.]+)\)/.exec(graph().attributes.transform)!.slice(1).map(Number);
const topic = (words: string) => page.box.all((e: any) => e.attributes.role === 'button' && e.attributes['aria-label'].startsWith(words))[0];
const marked = () => JSON.parse(browser.stored[KEY] ?? '{}');

describe('Curriculum graph', () => {
  it('moves with the pointer, also when the canvas is drawn smaller than it is', async () => {
    page = await open();
    browser.shown = { width: 525, height: 580 }; // half as wide: one pixel is two units
    const canvas = graph().parentNode.parentNode;
    await page.send(canvas, 'mousedown', { clientX: 100, clientY: 100 });
    await page.send(canvas, 'mousemove', { clientX: 150, clientY: 120 });
    await page.send(canvas, 'mouseup');
    expect(placed()).toEqual([100, 40, 1]);
  });

  it('zooms around the middle of the canvas and comes back to where it was', async () => {
    page = await open();
    await page.click(page.find('button', 'Zoom in'));
    const [x, y, zoom] = placed();
    expect(zoom).toBe(1.1);
    expect((525 - x) / zoom).toBeCloseTo(525);
    expect((290 - y) / zoom).toBeCloseTo(290);
    await page.click(page.find('button', 'Zoom out'));
    expect(placed()[0]).toBeCloseTo(0);
  });

  it('opens a topic with the keyboard', async () => {
    page = await open();
    const other = topic(thirdNode.label);
    expect(other.attributes).toMatchObject({ tabindex: '0', 'aria-pressed': 'false' });
    await page.key('Enter', other);
    expect(topic(thirdNode.label).attributes['aria-pressed']).toBe('true');
  });
});

describe('Progress', () => {
  it('keeps what another tab marked', async () => {
    page = await open();
    browser.stored[KEY] = JSON.stringify({ [secondNode.id]: 'mastered' });
    await page.click(page.find('button', 'Status:'));
    expect(marked()[secondNode.id]).toBe('mastered');
    expect(Object.keys(marked())).toHaveLength(2);
  });

  it('shows what another tab marked', async () => {
    page = await open();
    expect(topic(firstNode.label).attributes['aria-label']).not.toContain('mastered');
    browser.stored[KEY] = JSON.stringify({ [firstNode.id]: 'mastered' });
    await page.windowEvent('storage', { key: KEY });
    expect(topic(firstNode.label).attributes['aria-label']).toContain('mastered');
  });
});

describe('Skill gap', () => {
  it('puts the pasted stack into the share link and reads it back', async () => {
    page = await open(shareLink({ mode: 'gap', stack: 'django, 레디스' }));
    expect(page.find('textarea', 'Stack').value).toBe('django, 레디스');
    await page.type(page.find('textarea', 'Stack'), 'rust, tokio');
    await page.click(page.find('button', 'Share'));
    expect(sharedState().stack).toBe('rust, tokio');
  });

  it('leaves out a stack that is too long for a link', async () => {
    page = await open(shareLink({ mode: 'gap', stack: 'x'.repeat(4001) }));
    expect(page.find('textarea', 'Stack').value).not.toContain('xxx');
    await page.type(page.find('textarea', 'Stack'), 'y'.repeat(4001));
    await page.click(page.find('button', 'Share'));
    expect(sharedState()).not.toHaveProperty('stack');
  });
});

describe('Algorithm replay', () => {
  it('plays again from the start when it has ended', async () => {
    page = await open(shareLink({ mode: 'algo' }));
    for (let i = 0; i < 100; i++) await page.key('ArrowRight');
    expect(page.text()).not.toContain('Step 1 /');
    await page.key(' ');
    expect(page.text()).toContain('Step 1 /');
    expect(page.findAll('button', 'Pause')).toHaveLength(1);
  });
});
