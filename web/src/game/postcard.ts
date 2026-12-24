// The words on a share card: the place a land's postcard greets from, the one line a cook earned, and the
// caption to paste beside the picture. Pure, so every land and every case is tested.

/** What each land's postcard calls the place, line by line, in the order of cuisine_data.json. */
export const PLACES: Record<string, string> = {
  korean: 'Korea', japanese: 'Japan', northern_chinese: 'North China', sichuan: 'Sichuan', cantonese: 'Guangdong', jiangnan: 'Jiangnan',
  hunan: 'Hunan', fujian: 'Fujian', yunnan: 'Yunnan', hainanese: 'Hainan', taiwanese: 'Taiwan', xinjiang: 'Xinjiang', tibetan: 'Tibet',
  mongolian: 'Mongolia', vietnamese: 'Vietnam', thai: 'Thailand', lao: 'Laos', cambodian: 'Cambodia', burmese: 'Myanmar',
  malaysian_singaporean: 'Malaysia & Singapore', indonesian: 'Indonesia', filipino: 'the Philippines', pakistani: 'Pakistan',
  north_indian: 'North India', nepali: 'Nepal', bengali: 'Bengal', south_indian: 'South India', sri_lankan: 'Sri Lanka', turkish: 'Turkey',
  georgian: 'Georgia', levantine: 'the Levant', persian: 'Iran', central_asian: 'Central Asia', afghan: 'Afghanistan', arabian: 'Arabia',
  moroccan: 'Morocco', egyptian: 'Egypt', west_african: 'West Africa', nigerian: 'Nigeria', ethiopian: 'Ethiopia & Eritrea',
  east_african: 'East Africa', south_african: 'South Africa', british_irish: 'Britain & Ireland', nordic: 'the Nordics', french: 'France',
  german_austrian: 'Germany & Austria', eastern_european: 'Eastern Europe', russian: 'Russia', hungarian: 'Hungary', spanish: 'Spain',
  portuguese: 'Portugal', italian: 'Italy', balkan: 'the Balkans', greek: 'Greece', american: 'America', southern_soul: 'the American South',
  cajun_creole: 'Louisiana', mexican: 'Mexico', caribbean: 'the Caribbean', jamaican: 'Jamaica', peruvian: 'Peru', brazilian: 'Brazil',
  argentine: 'Argentina', canadian: 'Canada', inuit: 'the Arctic', hawaiian_polynesian: 'the Pacific Islands', australian: 'Australia',
};
/** The place in a sentence: "my 4th star in the Levant". */
export const placeIn = (land: string): string => PLACES[land] ?? land;
/** The place in capitals, without its article. */
export const placeBig = (land: string): string => placeIn(land).replace(/^the /, '').toUpperCase();
const startCase = (s: string) => s[0].toUpperCase() + s.slice(1);

/** What a cook earned that a card can tell; the first that applies is shown. */
export interface Earned { /** The new rank. */ rank?: string | null; /** Its land got its first dish. */ charted?: boolean; /** The star its land reached. */ star?: number; staple?: boolean; /** Which cook of the dish this was, from 1. */ nth: number }
/** The same from the award keys on another chef's postcard; null when the cook earned nothing. */
export function earnedFrom(keys: string[], land: string, nth: number): Earned | null {
  if (!keys.length) return null;
  const star = Math.max(0, ...keys.map(k => k.split(':')).filter(k => k[0] === 'star' && k[1] === land).map(k => Number(k[2])));
  return { rank: keys.find(k => k.startsWith('rank:'))?.slice(5) ?? null, charted: keys.includes(`cuisine:${land}`), star, staple: keys.some(k => k.startsWith('staple:')), nth };
}
export const ordinal = (n: number): string => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');

export function earnedLine(land: string, e: Earned): string {
  if (e.rank) return `Promoted to ${e.rank}`;
  if (e.charted) return `${startCase(placeIn(land))} charted`;
  if (e.star) return `${ordinal(e.star)} star in ${placeIn(land)}`;
  if (e.staple) return 'New staple';
  return e.nth <= 1 ? 'New dish' : 'Cooked again';
}

/** "Doenjang jjigae (된장찌개)"; the native name only when it adds something. */
export const fullName = (name: string, native: string | null): string => native && native !== name ? `${name} (${native})` : name;
const withLink = (text: string, link: string | null) => `${text}.${link ? ` My map: ${link}` : ''}`;
export function cookCaption(dish: { name: string; native: string | null; land: string }, e: Earned, link: string | null): string {
  const what = e.rank ? `and I am now a ${e.rank}` : e.charted ? `my first dish from ${placeIn(dish.land)}` : e.star ? `my ${ordinal(e.star)} star in ${placeIn(dish.land)}`
    : e.staple ? 'now a staple' : e.nth <= 1 ? 'cooked for the first time' : `cooked ${e.nth} times`;
  return withLink(`${fullName(dish.name, dish.native)}, ${what}`, link);
}
export const landCaption = (land: string, stars: number, dishes: number, link: string | null): string =>
  withLink(`${startCase(placeIn(land))} on my map: ${dishes} ${dishes === 1 ? 'dish' : 'dishes'}${stars ? ` and ${stars} ${stars === 1 ? 'star' : 'stars'}` : ''}`, link);
export const rankCaption = (rank: string, level: number, link: string | null): string => withLink(`${rank}, level ${level}`, link);
/** A file name made of plain letters. */
export const fileName = (name: string): string => `flavor-atlas-${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card'}.png`;

/** Breaks text into at most `max` lines that fit; what does not fit is cut with "...". Words longer than a line are split. */
export function wrap(text: string, max: number, fits: (s: string) => boolean): string[] {
  const out: string[] = [];
  let line = '';
  const words = text.trim().split(/\s+/).filter(Boolean);
  while (words.length) {
    const next = line ? `${line} ${words[0]}` : words[0];
    if (fits(next)) { line = next; words.shift(); continue; }
    if (!line) {
      const all = [...words[0]];
      let n = all.length - 1;
      while (n > 1 && !fits(all.slice(0, n).join(''))) n--;
      line = all.slice(0, n).join('');
      words[0] = all.slice(n).join('');
      if (!words[0]) words.shift();
    }
    if (out.length === max - 1) {
      if (words.length) {
        // whole words go first; a single long one is cut
        while (line.includes(' ') && !fits(`${line}...`)) line = line.slice(0, line.lastIndexOf(' '));
        while (line && !fits(`${line}...`)) line = [...line].slice(0, -1).join('').trimEnd(); line += '...';
      }
      return [...out, line];
    }
    out.push(line);
    line = '';
  }
  return line ? [...out, line] : out;
}
