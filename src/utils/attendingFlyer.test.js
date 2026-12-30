import { boxPixels, cleanName, designerSizes, flyerFileName, photoPlacement, startingName } from './attendingFlyer';

const box = { x: 100, y: 200, w: 300, h: 300 };

test('a photo always covers its window and keeps its proportions', () => {
  [{ width: 400, height: 900 }, { width: 1200, height: 500 }, { width: 50, height: 50 }].forEach((photo) => {
    [{}, { zoom: 2, x: 1, y: -1 }, { zoom: 9, x: 5, y: -7 }].forEach((view) => {
      const at = photoPlacement(photo, box, view);
      expect(at.w / at.h).toBeCloseTo(photo.width / photo.height, 5);
      expect(at.x).toBeLessThanOrEqual(box.x + 0.001);
      expect(at.y).toBeLessThanOrEqual(box.y + 0.001);
      expect(at.x + at.w).toBeGreaterThanOrEqual(box.x + box.w - 0.001);
      expect(at.y + at.h).toBeGreaterThanOrEqual(box.y + box.h - 0.001);
    });
  });
});

test('designer sizes are exact pixels', () => {
  const text = designerSizes();
  expect(text).toContain('Flyer size: 1080 × 1350 px (portrait, 4:5)');
  expect(text).toContain('Photo space: 500 × 500 px');
  expect(text).toContain('Name space: 580 × 104 px');
  expect(designerSizes(undefined, { w: 2160, h: 2700 })).toContain('Photo space: 1000 × 1000 px');
});

test('names are tidied and limited, and file names are safe', () => {
  expect(cleanName('  Ada   Obi ')).toBe(' Ada Obi ');
  expect(cleanName('x'.repeat(60))).toHaveLength(30);
  expect(flyerFileName('Adaeze Okonkwo-Bello', 'Rise & Build!')).toBe('adaeze-okonkwo-bello-rise-build-flyer.jpg');
  expect(startingName('Oluwadamilola Adaeze Okonkwo-Bello')).toBe('Oluwadamilola Adaeze');
  expect(startingName(' Ada  Obi ')).toBe('Ada Obi');
  expect(startingName('x'.repeat(40))).toHaveLength(30);
  expect(flyerFileName('محمد', '')).toBe('my-event-flyer.jpg');
  expect(boxPixels({ x: 0.5, y: 0.1, w: 0.2, h: 0.3 }, 1000, 2000)).toEqual({ x: 500, y: 200, w: 200, h: 600 });
});
