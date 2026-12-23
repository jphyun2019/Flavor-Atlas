// Country flags for cuisine badges: the main 1 to 4 countries of each cuisine, most important first.
// Flag art: flag-icons (MIT, https://github.com/lipis/flag-icons), square versions.
const URLS = import.meta.glob<string>(
  '/node_modules/flag-icons/flags/1x1/{kr,jp,cn,hk,mo,tw,np,bt,mn,vn,th,la,kh,mm,my,sg,id,ph,pk,in,bd,lk,tr,ge,lb,sy,jo,ps,ir,uz,kz,kg,tj,af,sa,ye,ae,om,ma,eg,sn,gh,ci,ml,ng,et,er,ke,tz,za,gb,ie,se,no,dk,fi,fr,de,at,pl,ua,cz,sk,ru,hu,es,pt,it,rs,hr,ba,bg,gr,us,mx,cu,pr,do,tt,jm,pe,br,ar,uy,ca,gl,ws,to,fj,pf,au}.svg',
  { query: '?url', import: 'default', eager: true },
);

export const FLAGS: Record<string, string[]> = {
  korean: ['kr'], japanese: ['jp'], northern_chinese: ['cn'], sichuan: ['cn'], cantonese: ['cn', 'hk', 'mo'],
  jiangnan: ['cn'], hunan: ['cn'], fujian: ['cn'], yunnan: ['cn'], hainanese: ['cn'], taiwanese: ['tw'], xinjiang: ['cn'],
  tibetan: ['cn', 'np', 'bt'], mongolian: ['mn'], vietnamese: ['vn'], thai: ['th'], lao: ['la'], cambodian: ['kh'],
  burmese: ['mm'], malaysian_singaporean: ['my', 'sg'], indonesian: ['id'], filipino: ['ph'], pakistani: ['pk'],
  north_indian: ['in'], nepali: ['np'], bengali: ['bd', 'in'], south_indian: ['in'], sri_lankan: ['lk'], turkish: ['tr'],
  georgian: ['ge'], levantine: ['lb', 'sy', 'jo', 'ps'], persian: ['ir'], central_asian: ['uz', 'kz', 'kg', 'tj'],
  afghan: ['af'], arabian: ['sa', 'ye', 'ae', 'om'], moroccan: ['ma'], egyptian: ['eg'], west_african: ['sn', 'gh', 'ci', 'ml'],
  nigerian: ['ng'], ethiopian: ['et', 'er'], east_african: ['ke', 'tz'], south_african: ['za'], british_irish: ['gb', 'ie'],
  nordic: ['se', 'no', 'dk', 'fi'], french: ['fr'], german_austrian: ['de', 'at'], eastern_european: ['pl', 'ua', 'cz', 'sk'],
  russian: ['ru'], hungarian: ['hu'], spanish: ['es'], portuguese: ['pt'], italian: ['it'], balkan: ['rs', 'hr', 'ba', 'bg'],
  greek: ['gr'], american: ['us'], southern_soul: ['us'], cajun_creole: ['us'], mexican: ['mx'], caribbean: ['cu', 'pr', 'do', 'tt'],
  jamaican: ['jm'], peruvian: ['pe'], brazilian: ['br'], argentine: ['ar', 'uy'], canadian: ['ca'], inuit: ['ca', 'gl'],
  hawaiian_polynesian: ['ws', 'to', 'fj', 'pf'], australian: ['au'],
};

const imgs = new Map<string, HTMLCanvasElement | null>();
const waiting = new Set<() => void>();
const SZ = 256;
/** The flag for a country code as a square canvas; starts loading it on first ask. The SVGs have no
 *  width or height of their own, so each is drawn once onto a canvas of a known size. */
export function flagImg(code: string): HTMLCanvasElement | null {
  if (imgs.has(code)) return imgs.get(code)!;
  imgs.set(code, null);
  const url = URLS[`/node_modules/flag-icons/flags/1x1/${code}.svg`];
  if (!url) return null;
  const im = new Image(SZ, SZ);
  im.onload = () => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = SZ;
    cv.getContext('2d')!.drawImage(im, 0, 0, SZ, SZ);
    imgs.set(code, cv);
    for (const f of waiting) f();
  };
  im.src = url;
  return null;
}
const colors = new Map<string, string[]>();
/** A cuisine's flag colours, up to three (or `most`), the largest first; warm cloth until its flags have loaded. */
export function flagColors(id: string, most = 3): string[] {
  const key = `${id}:${most}`, hit = colors.get(key);
  if (hit) return hit;
  const codes = FLAGS[id] ?? [], ims = codes.map(flagImg), n = 24, count = new Map<string, number>();
  if (!codes.length || ims.some(i => !i)) return ['#c9563c', '#f3e2c0', '#e0a02c'];
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.imageSmoothingEnabled = false;   // blended edges would add colours the flag does not have
  for (const im of ims) {
    c.drawImage(im!, 0, 0, n, n);
    const d = c.getImageData(0, 0, n, n).data;
    for (let i = 0; i < d.length; i += 4) {
      const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('');
      count.set(k, (count.get(k) ?? 0) + 1);
    }
  }
  const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const far = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) > 90;
  const out: string[] = [];
  for (const [k, v] of [...count].sort((a, b) => b[1] - a[1])) if (out.length < most && v >= n * n * ims.length * 0.012 && out.every(o => far(o, k))) out.push(k);
  // white leads no flag's bunting: a colour comes first
  const lead = out.findIndex(k => { const v = rgb(k); return Math.max(...v) - Math.min(...v) > 60; });
  if (lead > 0) out.unshift(...out.splice(lead, 1));
  colors.set(key, out);
  return out;
}
/** Run f whenever another flag finishes loading (to redraw cached badges). */
export function onFlagLoad(f: () => void): void { waiting.add(f); }
