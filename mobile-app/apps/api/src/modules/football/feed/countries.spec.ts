import { describe, expect, it } from 'vitest';

import {
  NATIONALITY_CODES,
  clubNationalityCode,
  countryCode,
  isNationalityCode,
} from './countries';

/**
 * Flags by every lineup player: the feed's country names, in every spelling it uses, turned
 * into the codes the app draws flags from — and nothing for a name that is not a country.
 */

/**
 * The provider's own country list (GET /countries, December 2026) as name=code: the spelling
 * it uses for each country it covers, with the code it gives it. "World" is left out.
 */
const PROVIDER_COUNTRIES =
  'Albania=AL, Algeria=DZ, Andorra=AD, Angola=AO, Antigua-And-Barbuda=AG, Argentina=AR, ' +
  'Armenia=AM, Aruba=AW, Australia=AU, Austria=AT, Azerbaijan=AZ, Bahrain=BH, ' +
  'Bangladesh=BD, Barbados=BB, Belarus=BY, Belgium=BE, Belize=BZ, Benin=BJ, Bermuda=BM, ' +
  'Bhutan=BT, Bolivia=BO, Bosnia=BA, Botswana=BW, Brazil=BR, Bulgaria=BG, ' +
  'Burkina-Faso=BF, Burundi=BI, Cambodia=KH, Cameroon=CM, Canada=CA, Chile=CL, China=CN, ' +
  'Chinese-Taipei=TW, Colombia=CO, Congo=CG, Congo-DR=CD, Costa-Rica=CR, Crimea=UA, ' +
  'Croatia=HR, Cuba=CU, Curacao=CW, Cyprus=CY, Czech-Republic=CZ, Denmark=DK, ' +
  'Dominican-Republic=DO, Ecuador=EC, Egypt=EG, El-Salvador=SV, England=GB-ENG, ' +
  'Estonia=EE, Eswatini=SZ, Ethiopia=ET, Faroe-Islands=FO, Fiji=FJ, Finland=FI, ' +
  'France=FR, Gabon=GA, Gambia=GM, Georgia=GE, Germany=DE, Ghana=GH, Gibraltar=GI, ' +
  'Greece=GR, Grenada=GD, Guadeloupe=GP, Guatemala=GT, Guinea=GN, Haiti=HT, Honduras=HN, ' +
  'Hong-Kong=HK, Hungary=HU, Iceland=IS, India=IN, Indonesia=ID, Iran=IR, Iraq=IQ, ' +
  'Ireland=IE, Israel=IL, Italy=IT, Ivory-Coast=CI, Jamaica=JM, Japan=JP, Jordan=JO, ' +
  'Kazakhstan=KZ, Kenya=KE, Kosovo=XK, Kuwait=KW, Kyrgyzstan=KG, Laos=LA, Latvia=LV, ' +
  'Lebanon=LB, Lesotho=LS, Liberia=LR, Libya=LY, Liechtenstein=LI, Lithuania=LT, ' +
  'Luxembourg=LU, Macau=MO, Macedonia=MK, Malawi=MW, Malaysia=MY, Maldives=MV, Mali=ML, ' +
  'Malta=MT, Mauritania=MR, Mauritius=MU, Mexico=MX, Moldova=MD, Mongolia=MN, ' +
  'Montenegro=ME, Morocco=MA, Myanmar=MM, Namibia=NA, Nepal=NP, Netherlands=NL, ' +
  'New-Zealand=NZ, Nicaragua=NI, Nigeria=NG, Northern-Ireland=GB-NIR, Norway=NO, Oman=OM, ' +
  'Pakistan=PK, Palestine=PS, Panama=PA, Paraguay=PY, Peru=PE, Philippines=PH, Poland=PL, ' +
  'Portugal=PT, Qatar=QA, Romania=RO, Russia=RU, Rwanda=RW, San-Marino=SM, ' +
  'Saudi-Arabia=SA, Scotland=GB-SCT, Senegal=SN, Serbia=RS, Singapore=SG, Slovakia=SK, ' +
  'Slovenia=SI, Somalia=SO, South-Africa=ZA, South-Korea=KR, Spain=ES, Sudan=SD, ' +
  'Suriname=SR, Sweden=SE, Switzerland=CH, Syria=SY, Tajikistan=TJ, Tanzania=TZ, ' +
  'Thailand=TH, Togo=TG, Trinidad-And-Tobago=TT, Tunisia=TN, Turkey=TR, Turkmenistan=TM, ' +
  'Uganda=UG, Ukraine=UA, United-Arab-Emirates=AE, Uruguay=UY, USA=US, Uzbekistan=UZ, ' +
  'Venezuela=VE, Vietnam=VN, Wales=GB-WLS, Yemen=YE, Zambia=ZM, Zimbabwe=ZW';

describe('countryCode', () => {
  it("gives the provider's own code for every country in its list", () => {
    const pairs = PROVIDER_COUNTRIES.split(/,\s*/).map((pair) => pair.split('='));
    expect(pairs).toHaveLength(170);
    for (const [name, code] of pairs) expect(countryCode(name), name).toBe(code);
  });

  it('reads the four home nations as countries of their own', () => {
    expect(countryCode('England')).toBe('GB-ENG');
    expect(countryCode('Scotland')).toBe('GB-SCT');
    expect(countryCode('Wales')).toBe('GB-WLS');
    expect(countryCode('Northern Ireland')).toBe('GB-NIR');
    expect(countryCode('Northern-Ireland')).toBe('GB-NIR');
    expect(countryCode('United Kingdom')).toBe('GB');
    // Ireland is its own country, not the north of it.
    expect(countryCode('Republic of Ireland')).toBe('IE');
  });

  it("reads a player's nationality the way FIFA spells it", () => {
    const fifa: Record<string, string> = {
      Israel: 'IL',
      Ghana: 'GH',
      "Côte d'Ivoire": 'CI',
      'Korea Republic': 'KR',
      'Congo DR': 'CD',
      'Cape Verde Islands': 'CV',
      'Bosnia and Herzegovina': 'BA',
      'Czech Republic': 'CZ',
      'North Macedonia': 'MK',
      'Guinea-Bissau': 'GW',
      'Equatorial Guinea': 'GQ',
      'China PR': 'CN',
      'Chinese Taipei': 'TW',
      'St. Kitts and Nevis': 'KN',
      Türkiye: 'TR',
      Curaçao: 'CW',
      Kosovo: 'XK',
      USA: 'US',
    };
    for (const [name, code] of Object.entries(fifa))
      expect(countryCode(name), name).toBe(code);
  });

  it('ignores accents, case, punctuation and a leading "the"', () => {
    expect(countryCode('cote d’ivoire')).toBe('CI');
    expect(countryCode('COTE D IVOIRE')).toBe('CI');
    expect(countryCode('  The Gambia ')).toBe('GM');
    expect(countryCode('Trinidad & Tobago')).toBe('TT');
    expect(countryCode('Saint Kitts & Nevis')).toBe('KN');
  });

  it('gives nothing for a name that is not a country', () => {
    for (const name of ['World', 'Europe', 'Atlantis', '', '   ', null, undefined]) {
      expect(countryCode(name), String(name)).toBeNull();
    }
  });

  it('only ever gives a code the app can draw a flag for', () => {
    expect(NATIONALITY_CODES.size).toBe(254);
    for (const code of NATIONALITY_CODES) {
      expect(code).toMatch(/^([A-Z]{2}|GB-(ENG|SCT|WLS|NIR))$/);
    }
  });
});

describe('clubNationalityCode', () => {
  it("keeps the club's own code, in upper case", () => {
    expect(clubNationalityCode('IL')).toBe('IL');
    expect(clubNationalityCode('gh')).toBe('GH');
    expect(clubNationalityCode('UK')).toBe('GB');
  });

  it('drops a code that names no country', () => {
    for (const value of ['ZZ', 'XX', 'I', 'ISR', '', null, undefined]) {
      expect(clubNationalityCode(value), String(value)).toBeNull();
    }
  });

  it('agrees with isNationalityCode', () => {
    expect(isNationalityCode('IL')).toBe(true);
    expect(isNationalityCode('GB-SCT')).toBe(true);
    expect(isNationalityCode('il')).toBe(false);
    expect(isNationalityCode('GB-XYZ')).toBe(false);
  });
});
