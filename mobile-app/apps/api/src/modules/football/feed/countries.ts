/**
 * Country names to the codes a lineup's flags are drawn from.
 *
 * The live data feed names a player's country in words ("Israel", "Ghana", "Côte d'Ivoire"),
 * and spells some of them its own way: hyphenated in its country list ("Ivory-Coast",
 * "Congo-DR"), FIFA's way on a player ("Korea Republic", "Cape Verde Islands"). An app wants
 * a code. This turns any of those spellings into one:
 *
 *   - ISO 3166-1 alpha-2, upper case ("IL", "GH", "CI");
 *   - "GB-ENG", "GB-SCT", "GB-WLS" or "GB-NIR" for the four home nations, which play as
 *     countries of their own (the provider's codes for them, and ISO 3166-2's);
 *   - "XK" for Kosovo, as the provider codes it: a FIFA member without an ISO code;
 *   - null for anything else, so the app shows no flag rather than a wrong one.
 *
 * A fixed table, not a lookup at run time: a flag never depends on another request, and every
 * name the feed has used is tested (countries.spec.ts).
 */

/** Every ISO 3166-1 code, its English name (as Unicode CLDR gives it), then other spellings. */
const COUNTRIES: readonly (readonly [code: string, ...names: string[]])[] = [
  ['AD', 'Andorra'],
  ['AE', 'United Arab Emirates', 'UAE'],
  ['AF', 'Afghanistan'],
  ['AG', 'Antigua & Barbuda'],
  ['AI', 'Anguilla'],
  ['AL', 'Albania'],
  ['AM', 'Armenia'],
  ['AO', 'Angola'],
  ['AQ', 'Antarctica'],
  ['AR', 'Argentina'],
  ['AS', 'American Samoa'],
  ['AT', 'Austria'],
  ['AU', 'Australia'],
  ['AW', 'Aruba'],
  ['AX', 'Åland Islands'],
  ['AZ', 'Azerbaijan'],
  ['BA', 'Bosnia & Herzegovina', 'Bosnia', 'Bosnia-Herzegovina'],
  ['BB', 'Barbados'],
  ['BD', 'Bangladesh'],
  ['BE', 'Belgium'],
  ['BF', 'Burkina Faso'],
  ['BG', 'Bulgaria'],
  ['BH', 'Bahrain'],
  ['BI', 'Burundi'],
  ['BJ', 'Benin'],
  ['BL', 'St. Barthélemy'],
  ['BM', 'Bermuda'],
  ['BN', 'Brunei', 'Brunei Darussalam'],
  ['BO', 'Bolivia'],
  ['BQ', 'Caribbean Netherlands'],
  ['BR', 'Brazil'],
  ['BS', 'Bahamas'],
  ['BT', 'Bhutan'],
  ['BV', 'Bouvet Island'],
  ['BW', 'Botswana'],
  ['BY', 'Belarus'],
  ['BZ', 'Belize'],
  ['CA', 'Canada'],
  ['CC', 'Cocos (Keeling) Islands'],
  [
    'CD',
    'Congo - Kinshasa',
    'Congo DR',
    'DR Congo',
    'Democratic Republic of the Congo',
    'Congo (Kinshasa)',
    'Zaire',
  ],
  ['CF', 'Central African Republic'],
  [
    'CG',
    'Congo - Brazzaville',
    'Congo',
    'Republic of the Congo',
    'Congo Republic',
    'Congo (Brazzaville)',
  ],
  ['CH', 'Switzerland'],
  ['CI', "Côte d'Ivoire", 'Ivory Coast'],
  ['CK', 'Cook Islands'],
  ['CL', 'Chile'],
  ['CM', 'Cameroon'],
  ['CN', 'China', 'China PR', "People's Republic of China"],
  ['CO', 'Colombia'],
  ['CR', 'Costa Rica'],
  ['CU', 'Cuba'],
  ['CV', 'Cape Verde', 'Cape Verde Islands', 'Cabo Verde'],
  ['CW', 'Curaçao'],
  ['CX', 'Christmas Island'],
  ['CY', 'Cyprus'],
  ['CZ', 'Czechia', 'Czech Republic'],
  ['DE', 'Germany'],
  ['DJ', 'Djibouti'],
  ['DK', 'Denmark'],
  ['DM', 'Dominica'],
  ['DO', 'Dominican Republic'],
  ['DZ', 'Algeria'],
  ['EC', 'Ecuador'],
  ['EE', 'Estonia'],
  ['EG', 'Egypt'],
  ['EH', 'Western Sahara'],
  ['ER', 'Eritrea'],
  ['ES', 'Spain'],
  ['ET', 'Ethiopia'],
  ['FI', 'Finland'],
  ['FJ', 'Fiji'],
  ['FK', 'Falkland Islands'],
  ['FM', 'Micronesia'],
  ['FO', 'Faroe Islands'],
  ['FR', 'France'],
  ['GA', 'Gabon'],
  ['GB', 'United Kingdom', 'Great Britain', 'UK', 'Britain'],
  ['GD', 'Grenada'],
  ['GE', 'Georgia'],
  ['GF', 'French Guiana'],
  ['GG', 'Guernsey'],
  ['GH', 'Ghana'],
  ['GI', 'Gibraltar'],
  ['GL', 'Greenland'],
  ['GM', 'Gambia'],
  ['GN', 'Guinea'],
  ['GP', 'Guadeloupe'],
  ['GQ', 'Equatorial Guinea'],
  ['GR', 'Greece'],
  ['GS', 'South Georgia & South Sandwich Islands'],
  ['GT', 'Guatemala'],
  ['GU', 'Guam'],
  ['GW', 'Guinea-Bissau'],
  ['GY', 'Guyana'],
  ['HK', 'Hong Kong SAR China', 'Hong Kong', 'Hong Kong, China'],
  ['HM', 'Heard & McDonald Islands'],
  ['HN', 'Honduras'],
  ['HR', 'Croatia'],
  ['HT', 'Haiti'],
  ['HU', 'Hungary'],
  ['ID', 'Indonesia'],
  ['IE', 'Ireland', 'Republic of Ireland'],
  ['IL', 'Israel'],
  ['IM', 'Isle of Man'],
  ['IN', 'India'],
  ['IO', 'British Indian Ocean Territory'],
  ['IQ', 'Iraq'],
  ['IR', 'Iran', 'IR Iran', 'Islamic Republic of Iran'],
  ['IS', 'Iceland'],
  ['IT', 'Italy'],
  ['JE', 'Jersey'],
  ['JM', 'Jamaica'],
  ['JO', 'Jordan'],
  ['JP', 'Japan'],
  ['KE', 'Kenya'],
  ['KG', 'Kyrgyzstan', 'Kyrgyz Republic'],
  ['KH', 'Cambodia'],
  ['KI', 'Kiribati'],
  ['KM', 'Comoros'],
  ['KN', 'St. Kitts & Nevis', 'Saint Kitts and Nevis'],
  ['KP', 'North Korea', 'Korea DPR', 'DPR Korea'],
  ['KR', 'South Korea', 'Korea Republic', 'Republic of Korea', 'Korea'],
  ['KW', 'Kuwait'],
  ['KY', 'Cayman Islands'],
  ['KZ', 'Kazakhstan'],
  ['LA', 'Laos', 'Lao PDR'],
  ['LB', 'Lebanon'],
  ['LC', 'St. Lucia'],
  ['LI', 'Liechtenstein'],
  ['LK', 'Sri Lanka'],
  ['LR', 'Liberia'],
  ['LS', 'Lesotho'],
  ['LT', 'Lithuania'],
  ['LU', 'Luxembourg'],
  ['LV', 'Latvia'],
  ['LY', 'Libya'],
  ['MA', 'Morocco'],
  ['MC', 'Monaco'],
  ['MD', 'Moldova', 'Republic of Moldova'],
  ['ME', 'Montenegro'],
  ['MF', 'St. Martin'],
  ['MG', 'Madagascar'],
  ['MH', 'Marshall Islands'],
  ['MK', 'North Macedonia', 'Macedonia', 'FYR Macedonia'],
  ['ML', 'Mali'],
  ['MM', 'Myanmar (Burma)', 'Myanmar', 'Burma'],
  ['MN', 'Mongolia'],
  ['MO', 'Macao SAR China', 'Macau', 'Macao', 'Macau, China'],
  ['MP', 'Northern Mariana Islands'],
  ['MQ', 'Martinique'],
  ['MR', 'Mauritania'],
  ['MS', 'Montserrat'],
  ['MT', 'Malta'],
  ['MU', 'Mauritius'],
  ['MV', 'Maldives'],
  ['MW', 'Malawi'],
  ['MX', 'Mexico'],
  ['MY', 'Malaysia'],
  ['MZ', 'Mozambique'],
  ['NA', 'Namibia'],
  ['NC', 'New Caledonia'],
  ['NE', 'Niger'],
  ['NF', 'Norfolk Island'],
  ['NG', 'Nigeria'],
  ['NI', 'Nicaragua'],
  ['NL', 'Netherlands', 'Holland'],
  ['NO', 'Norway'],
  ['NP', 'Nepal'],
  ['NR', 'Nauru'],
  ['NU', 'Niue'],
  ['NZ', 'New Zealand'],
  ['OM', 'Oman'],
  ['PA', 'Panama'],
  ['PE', 'Peru'],
  ['PF', 'French Polynesia', 'Tahiti'],
  ['PG', 'Papua New Guinea'],
  ['PH', 'Philippines'],
  ['PK', 'Pakistan'],
  ['PL', 'Poland'],
  ['PM', 'St. Pierre & Miquelon'],
  ['PN', 'Pitcairn Islands'],
  ['PR', 'Puerto Rico'],
  ['PS', 'Palestinian Territories', 'Palestine', 'State of Palestine'],
  ['PT', 'Portugal'],
  ['PW', 'Palau'],
  ['PY', 'Paraguay'],
  ['QA', 'Qatar'],
  ['RE', 'Réunion'],
  ['RO', 'Romania'],
  ['RS', 'Serbia'],
  ['RU', 'Russia', 'Russian Federation'],
  ['RW', 'Rwanda'],
  ['SA', 'Saudi Arabia'],
  ['SB', 'Solomon Islands'],
  ['SC', 'Seychelles'],
  ['SD', 'Sudan'],
  ['SE', 'Sweden'],
  ['SG', 'Singapore'],
  ['SH', 'St. Helena'],
  ['SI', 'Slovenia'],
  ['SJ', 'Svalbard & Jan Mayen'],
  ['SK', 'Slovakia', 'Slovak Republic'],
  ['SL', 'Sierra Leone'],
  ['SM', 'San Marino'],
  ['SN', 'Senegal'],
  ['SO', 'Somalia'],
  ['SR', 'Suriname'],
  ['SS', 'South Sudan'],
  ['ST', 'São Tomé & Príncipe', 'São Tomé e Príncipe'],
  ['SV', 'El Salvador'],
  ['SX', 'Sint Maarten'],
  ['SY', 'Syria', 'Syrian Arab Republic'],
  ['SZ', 'Eswatini', 'Swaziland'],
  ['TC', 'Turks & Caicos Islands'],
  ['TD', 'Chad'],
  ['TF', 'French Southern Territories'],
  ['TG', 'Togo'],
  ['TH', 'Thailand'],
  ['TJ', 'Tajikistan'],
  ['TK', 'Tokelau'],
  ['TL', 'Timor-Leste', 'East Timor'],
  ['TM', 'Turkmenistan'],
  ['TN', 'Tunisia'],
  ['TO', 'Tonga'],
  ['TR', 'Türkiye', 'Turkey'],
  ['TT', 'Trinidad & Tobago'],
  ['TV', 'Tuvalu'],
  ['TW', 'Taiwan', 'Chinese Taipei'],
  ['TZ', 'Tanzania', 'United Republic of Tanzania'],
  ['UA', 'Ukraine', 'Crimea'],
  ['UG', 'Uganda'],
  ['UM', 'U.S. Outlying Islands'],
  ['US', 'United States', 'USA', 'United States of America'],
  ['UY', 'Uruguay'],
  ['UZ', 'Uzbekistan'],
  ['VA', 'Vatican City', 'Vatican', 'Holy See'],
  ['VC', 'St. Vincent & Grenadines', 'Saint Vincent and the Grenadines'],
  ['VE', 'Venezuela'],
  ['VG', 'British Virgin Islands'],
  ['VI', 'U.S. Virgin Islands', 'US Virgin Islands'],
  ['VN', 'Vietnam', 'Viet Nam'],
  ['VU', 'Vanuatu'],
  ['WF', 'Wallis & Futuna'],
  ['WS', 'Samoa'],
  ['XK', 'Kosovo'],
  ['YE', 'Yemen'],
  ['YT', 'Mayotte'],
  ['ZA', 'South Africa'],
  ['ZM', 'Zambia'],
  ['ZW', 'Zimbabwe'],
  ['GB-ENG', 'England'],
  ['GB-NIR', 'Northern Ireland'],
  ['GB-SCT', 'Scotland'],
  ['GB-WLS', 'Wales'],
];

/**
 * A name reduced to what tells countries apart: no accents, case, punctuation, spaces or
 * leading "the", "&" read as "and" and "St." as "Saint" — so "Côte d’Ivoire" meets
 * "COTE D IVOIRE", and "St. Kitts & Nevis" meets "Saint-Kitts-And-Nevis".
 */
function normalise(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’‘`´]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^the /, '')
    .replace(/\bst\b/g, 'saint')
    .replace(/ /g, '');
}

const BY_NAME: ReadonlyMap<string, string> = new Map(
  COUNTRIES.flatMap(([code, ...names]) =>
    names.map((name) => [normalise(name), code] as const),
  ),
);

/** Every code a response may give for a nationality. */
export const NATIONALITY_CODES: ReadonlySet<string> = new Set(COUNTRIES.map(([code]) => code));

/** Whether a value is a code this API gives for a nationality. */
export function isNationalityCode(value: string): boolean {
  return NATIONALITY_CODES.has(value);
}

/** The code for a country as the live data feed names it, or null when it names none. */
export function countryCode(name: string | null | undefined): string | null {
  const key = name ? normalise(name) : '';
  return key ? (BY_NAME.get(key) ?? null) : null;
}

/**
 * A squad player's nationality as the club stored it (Player.nationality, two letters), as
 * a code a response may give: upper case, and only a real one. "UK" is the one non-ISO
 * spelling of a real country a person would type, so it is read as "GB".
 */
export function clubNationalityCode(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase();
  if (!code) return null;
  if (code === 'UK') return 'GB';
  return /^[A-Z]{2}$/.test(code) && NATIONALITY_CODES.has(code) ? code : null;
}
