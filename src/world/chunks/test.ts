// M1 test chunk: a dawn rooftop, a street gap, in through an office window, across the office, out the far window.
import { Builder } from '../builder.ts';
import type { Level } from '../../sim/level.ts';
import type { AOPlane } from '../builder.ts';

export function buildTestChunk(seed = 7): { level: Level; ao: AOPlane[] } {
  const b = new Builder(seed);
  const L = b.L;

  // ---- building A: the rooftop we start on (roof at y = 0) -------------------------------------
  const ax0 = -46, ax1 = 14;
  b.box(ax0, -60, ax1, 0, -12, 1.5, { mat: 'brickRed', top: 'roofTar', right: 'brickRed', tile: 4 }, 'solid');
  // facade windows (front face, lit warm at dawn: somebody is up)
  for (let fx = ax0 + 4; fx < ax1 - 3; fx += 7) for (let fy = -12; fy > -60; fy -= 13) {
    const lit = b.rnd() < 0.35;
    b.box(fx - 0.3, fy - 0.3, fx + 3.3, fy + 5.3, 1.5, 1.7, { mat: 'concrete', tint: [0.85, 0.8, 0.74] });
    b.box(fx, fy, fx + 3, fy + 5, 1.7, 1.75, { mat: 'glass', emissive: lit ? 0.9 : 0.08, tint: lit ? [1.2, 0.85, 0.5] : [0.6, 0.65, 0.8] });
  }
  b.box(ax0, 0, ax1, 1.4, -12.6, -11.6, { mat: 'brickRed', top: 'concrete' });              // back parapet
  b.box(ax0 - 0.2, -0.6, ax1 + 0.3, 0.25, 1.4, 1.9, { mat: 'concrete', tint: [0.9, 0.86, 0.8] }); // front coping
  // rooftop furniture
  b.chimney(-24, 0, 2.2, 4.2, -4);
  b.washingLine(-16, -4, 0, 6.2, -0.3);
  // water tank on stilts (pass under or over)
  for (const sx of [3.2, 7.8]) b.box(sx - 0.15, 0, sx + 0.15, 6.5, -2.2, -1.9, { mat: 'woodDark' }, 'solid');
  b.box(2.2, 6.5, 8.8, 7.2, -4.5, 0.5, { mat: 'woodPlank', tint: [0.75, 0.6, 0.5] }, 'solid');
  b.cyl(5.5, 7.2, 12, -2, 3.0, 'woodPlank', [0.8, 0.62, 0.48], false);
  b.box(2.2, 7.2, 8.8, 12, -0.4, 0.2, { mat: 'woodPlank', tint: [0.8, 0.62, 0.48] }, 'solid'); // tank cross-section collider proxy
  b.space(ax0 - 20, -60, ax1 + 4, 40, 'rooftop', false, 16);
  b.checkpoint(-44, 1, -38, 10, -41, 4, 1, 1);
  L.start = { x: -41, y: 4, facing: 1 };

  // ---- street gap: far below is certain death --------------------------------------------------
  b.box(ax1, -62, 24, -60, -12, 1.5, { mat: 'asphalt' }, 'hazard');

  // ---- building B: the office tower (office floor at y = -3, window sill 0.6 above... at y = 0.6) -----
  const bx0 = 23, bx1 = 71;
  const yOff = -3, hRoom = 11, f2f = 13;
  const wallTint: [number, number, number] = [1.0, 0.94, 0.84];
  for (let fl = -2; fl <= 1; fl++) {
    const y0 = yOff + fl * f2f, y1 = y0 + hRoom;
    const main = fl === 0;
    b.room(bx0, y0, bx1, y1, {
      wall: main ? 'plasterWhite' : fl > 0 ? 'wallpaperStripe' : 'plasterGreen', floor: main ? 'carpetOffice' : 'parquet', ceil: 'plasterWhite',
      openL: [y0 + 3.6, y0 + 8.6], openR: [y0 + 3.6, y0 + 8.6], ext: 'brickBrown', wallTint: main ? wallTint : undefined,
      skirting: 'woodDark', noCeil: fl !== 1 ? false : false,
    });
    if (!main) { // dim neighbours: a few silhouettes so the tower reads as inhabited
      for (let x = bx0 + 5; x < bx1 - 6; x += 11 + Math.floor(b.rnd() * 4)) {
        if (b.rnd() < 0.5) b.desk(x, y0, 5, -5.5); else { b.shelf(x, x + 5, y0 + 4.5, -6, 1.4); b.books(x + 0.2, x + 4.8, y0 + 4.5, 1.1, 1.6, -6, false); }
      }
      b.L.props.push({ kind: 'light', x: (bx0 + bx1) / 2, y: y1 - 1, z: -2, w: 0, h: 0, d: 0, params: { r: 0, g: 0, b: 0, i: 0 }, seed: 0 });
    }
  }
  // roof of B
  b.box(bx0 - 1, yOff + 2 * f2f - 1, bx1 + 1, yOff + 2 * f2f + 0.2, -6.6, 1.2, { mat: 'concrete', top: 'roofTar' }, 'solid');
  const y0 = yOff, y1 = yOff + hRoom;
  // office interior: intro (desk under the window), build (fan), peak (fan + pendant), release (shelf, exit window)
  b.desk(bx0 + 3, y0, 6, -5.2);
  b.deskLamp(bx0 + 7.5, y0 + 3, -4.2, -1);
  b.fan(bx0 + 17, y1, 2.4, 2.6, 2.4, 0);
  b.desk(bx0 + 14, y0, 6, -5.2);
  b.pendant(bx0 + 27, y1, 4.2, 0.55, 1.6, 0.0);
  b.fan(bx0 + 35, y1, 2.0, 2.4, -2.9, 1.2);
  b.desk(bx0 + 31, y0, 7, -5.2);
  b.deskLamp(bx0 + 33, y0 + 3, -4.6, 1);
  b.shelf(bx0 + 40, bx1 - 0.2, y0 + 6.8, -6, 1.5);
  b.books(bx0 + 40.3, bx1 - 0.5, y0 + 6.8, 1.0, 1.7, -6, false);
  // fluorescent ceiling panels (emissive) + their light
  for (let x = bx0 + 6; x < bx1 - 4; x += 12) {
    b.box(x, y1 - 0.12, x + 4, y1, -4.5, -1.5, { mat: 'paperWhite', emissive: 1.6, tint: [1.0, 1.0, 0.96] });
    b.L.props.push({ kind: 'light', x: x + 2, y: y1 - 1.5, z: -1.5, w: 9, h: 0, d: 0, params: { r: 0.85, g: 0.92, b: 1.0, i: 0.55 }, seed: 0 });
  }
  b.space(bx0 - 1, y0, bx1 + 1, y1, 'office', true, 12);
  b.checkpoint(bx0, y0 + 3.6, bx0 + 3, y0 + 8.6, bx0 + 1.5, y0 + 6, 1, 3);

  // ---- outside again after the far window ------------------------------------------------------
  b.box(bx1 + 1, -62, bx1 + 30, -60, -12, 1.5, { mat: 'asphalt' }, 'hazard');
  b.space(bx1 + 1, -60, bx1 + 40, 40, 'street', false, 16);
  L.finish = { x0: bx1 + 12, y0: -60, x1: bx1 + 40, y1: 60 };

  return { level: b.finish(), ao: b.ao };
}
