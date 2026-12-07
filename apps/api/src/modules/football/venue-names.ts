/**
 * Stadium names in the app's three languages.
 *
 * The live data feed names a ground in English only, and the match stores that one string
 * (`Match.venueName`), so a supporter reading in Arabic or Hebrew would otherwise meet
 * "Doha Stadium" in Latin letters on a card that is otherwise all theirs. The grounds the
 * club plays at are few and change rarely, so they are named here once, in the form the
 * club's own channels write them, rather than in a table nobody would keep up.
 *
 * Keyed by the feed's spelling, folded (see {@link fold}), and that includes the feed's
 * stray spellings: "Taddi Malcha" is Teddy Stadium. A ground missing from the list keeps the
 * feed's name: an English name is better than none, and adding a line here is all a new
 * ground needs.
 */
const VENUES: Record<string, { en: string; he: string; ar: string }> = {
  'doha stadium': { en: 'Doha Stadium', he: 'אצטדיון דוחא', ar: 'ملعب الدوحة' },
  'sammy ofer stadium': {
    en: 'Sammy Ofer Stadium',
    he: 'אצטדיון סמי עופר',
    ar: 'ملعب سامي عوفر',
  },
  'bloomfield stadium': {
    en: 'Bloomfield Stadium',
    he: 'אצטדיון בלומפילד',
    ar: 'ملعب بلومفيلد',
  },
  'teddy stadium': { en: 'Teddy Stadium', he: 'אצטדיון טדי', ar: 'ملعب تيدي' },
  'taddi malcha': { en: 'Teddy Stadium', he: 'אצטדיון טדי', ar: 'ملعب تيدي' },
  'hamoshava stadium': {
    en: 'HaMoshava Stadium',
    he: 'אצטדיון המושבה',
    ar: 'ملعب هموشافا',
  },
  'green stadium': { en: 'Green Stadium', he: 'אצטדיון גרין', ar: 'ملعب غرين' },
  'kiryat shmona municipal stadium': {
    en: 'Kiryat Shmona Municipal Stadium',
    he: 'האצטדיון העירוני קריית שמונה',
    ar: 'الملعب البلدي في كريات شمونة',
  },
  'netanya stadium': { en: 'Netanya Stadium', he: 'אצטדיון נתניה', ar: 'ملعب نتانيا' },
  'toto turner stadium': {
    en: 'Toto Turner Stadium',
    he: 'אצטדיון טוטו טרנר',
    ar: 'ملعب توتو تيرنر',
  },
  'turner stadium': {
    en: 'Turner Stadium',
    he: 'אצטדיון טרנר',
    ar: 'ملعب تيرنر',
  },
};

/** Case, spacing and the feed's habit of trailing whitespace do not make a new ground. */
function fold(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * The ground's name in [locale], or the feed's own name when the ground is not one this
 * file knows. A blank name is no name.
 */
export function localizedVenueName(name: string | null, locale: string): string | null {
  const trimmed = name?.trim();
  if (!trimmed) return null;
  const known = VENUES[fold(trimmed)];
  if (!known) return trimmed;
  return locale === 'he' ? known.he : locale === 'ar' ? known.ar : known.en;
}
