// Country flags for cuisine badges: the main 1 to 4 countries of each cuisine, most important first.
// Flag art: flag-icons (MIT, https://github.com/lipis/flag-icons), square versions.
const URLS = import.meta.glob<string>(
  '/node_modules/flag-icons/flags/1x1/{kr,kp,jp,cn,hk,mo,tw,np,bt,mn,vn,th,la,kh,mm,my,sg,id,ph,pk,in,bd,lk,tr,ge,lb,sy,jo,ps,ir,uz,kz,kg,tj,af,sa,ye,ae,om,ma,eg,sn,gh,ci,ml,ng,et,er,ke,tz,za,gb,ie,se,no,dk,fi,fr,de,at,pl,ua,cz,sk,ru,hu,es,pt,it,rs,hr,ba,bg,gr,us,mx,cu,pr,do,tt,jm,pe,br,ar,uy,ca,gl,ws,to,fj,pf,au}.svg',
  { query: '?url', import: 'default', eager: true },
);

export const FLAGS: Record<string, string[]> = {
  korean: ['kr', 'kp'], japanese: ['jp'], northern_chinese: ['cn'], sichuan: ['cn'], cantonese: ['cn', 'hk', 'mo'],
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
/** Run f whenever another flag finishes loading (to redraw cached badges). */
export function onFlagLoad(f: () => void): void { waiting.add(f); }
