// Shared IDs used across sim, render, audio and UI. Keep this file tiny and stable.

export type ZoneId =
  | 'bedroom' | 'rooftop' | 'street' | 'office' | 'lightwell'
  | 'library' | 'laundromat' | 'stairwell' | 'subway' | 'nightroof';

/** Material cells in the procedural texture atlas (src/render/texgen.ts). 1 world unit = 25 cm. */
export type MatId =
  | 'brickRed' | 'brickBrown' | 'brickPainted'
  | 'plasterWhite' | 'plasterWarm' | 'plasterGreen'
  | 'wallpaperStripe' | 'wallpaperDamask' | 'wallpaperKids'
  | 'woodPlank' | 'woodDark' | 'woodLight' | 'woodPanel' | 'parquet'
  | 'carpetOffice' | 'rugPattern'
  | 'tileWhite' | 'tileSubway' | 'tileChecker' | 'terrazzo'
  | 'concrete' | 'concreteStained' | 'asphalt' | 'roofTar' | 'roofTin' | 'slate'
  | 'metalBrushed' | 'metalPainted' | 'metalRust'
  | 'glass' | 'letterPaper' | 'paperWhite' | 'cardboard' | 'cork'
  | 'bookSpines' | 'bookSpines2' | 'bookCloth'
  | 'fabricLinen' | 'fabricStripe' | 'curtain'
  | 'stone' | 'noise';

export type QualityTier = 'low' | 'mid' | 'high';
