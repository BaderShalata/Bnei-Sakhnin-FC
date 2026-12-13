import { describe, expect, it } from 'vitest';

import { localizedVenueName } from './venue-names';

/** The ground on a match card, in the supporter's language rather than the feed's. */
describe('localizedVenueName', () => {
  it("names the club's ground in each of the app's languages", () => {
    expect(localizedVenueName('Doha Stadium', 'ar')).toBe('ملعب الدوحة');
    expect(localizedVenueName('Doha Stadium', 'he')).toBe('אצטדיון דוחא');
    expect(localizedVenueName('Doha Stadium', 'en')).toBe('Doha Stadium');
  });

  it("reads the feed's spelling loosely, stray spellings included", () => {
    expect(localizedVenueName('  doha   STADIUM ', 'he')).toBe('אצטדיון דוחא');
    // The feed's other name for Teddy Stadium, which it uses for some fixtures.
    expect(localizedVenueName('Taddi Malcha', 'en')).toBe('Teddy Stadium');
    expect(localizedVenueName('Taddi Malcha', 'ar')).toBe('ملعب تيدي');
  });

  it("keeps the feed's name for a ground it does not know", () => {
    expect(localizedVenueName('Estadio Nuevo', 'he')).toBe('Estadio Nuevo');
    expect(localizedVenueName(' Estadio Nuevo ', 'ar')).toBe('Estadio Nuevo');
  });

  it('falls back to English for a language the list has no name in', () => {
    expect(localizedVenueName('Doha Stadium', 'fr')).toBe('Doha Stadium');
  });

  it('has no name for a match without a ground', () => {
    expect(localizedVenueName(null, 'he')).toBeNull();
    expect(localizedVenueName('   ', 'ar')).toBeNull();
  });
});
