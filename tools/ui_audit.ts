// Looks for the small flaws that make a screen look unfinished: words cut off or squashed, text over text,
// pictures off their pixel size, type that is not one of the three sizes, things off the screen.
// With AUDIT=1 every screenshot of the shots scripts is checked, and what is found goes to build/audit.txt.

/** Runs in the page; returns one line per flaw. */
export function audit(): string[] {
  const out: string[] = [], W = innerWidth, H = innerHeight;
  const name = (e: Element) => {
    const own = e.id ? `#${e.id}` : e.tagName.toLowerCase() + [...e.classList].slice(0, 3).map(c => `.${c}`).join('');
    const up = e.parentElement?.closest('[id]');
    return `${up ? `#${up.id} ` : ''}${own} "${(e.textContent || (e as HTMLInputElement).placeholder || '').trim().slice(0, 40)}"`;
  };
  const shown = (e: Element) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  /** The part of a box that its scrolling and clipping parents let through; null when nothing. */
  const visible = (r: DOMRect, e: Element | null) => {
    let [x0, y0, x1, y1] = [Math.max(r.left, 0), Math.max(r.top, 0), Math.min(r.right, W), Math.min(r.bottom, H)];
    for (; e; e = e.parentElement) if (getComputedStyle(e).overflow !== 'visible') {
      const q = e.getBoundingClientRect();
      x0 = Math.max(x0, q.left); y0 = Math.max(y0, q.top); x1 = Math.min(x1, q.right); y1 = Math.min(y1, q.bottom);
    }
    return x1 - x0 > 1 && y1 - y0 > 1 ? [x0, y0, x1, y1] : null;
  };
  // the surface on top: things under an open dialog are not looked at
  const top = document.elementFromPoint(W / 2, H / 2)?.closest('#recap,#share,#pcard,#note,#photo,#signup,#menu,#party') ?? document.getElementById('app')!;
  const texts: { e: Element; r: DOMRect }[] = [];
  for (const e of top.querySelectorAll('*')) {
    if (!shown(e)) continue;
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) {
      const f = e as HTMLTextAreaElement, line = parseFloat(s.lineHeight);
      if (f.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) < line * (f.rows || 1) - 1) out.push(`squashed field ${name(e)} ${f.clientHeight}px`);
      const v = f.value;
      if (e.tagName !== 'SELECT' && !v && f.placeholder) { f.value = f.placeholder; if (f.scrollWidth > f.clientWidth + 1) out.push(`placeholder too long ${name(e)}`); f.value = v; }
    }
    if (e.tagName === 'IMG') {
      const i = e as HTMLImageElement;
      if (i.complete && !i.naturalWidth) out.push(`broken image ${name(e)}`);
      else if (s.imageRendering !== 'auto' && s.objectFit === 'fill') {
        const kx = i.clientWidth / i.naturalWidth, ky = i.clientHeight / i.naturalHeight;
        if (Math.abs(kx - ky) > 0.02) out.push(`stretched image ${name(e)} ${i.naturalWidth}x${i.naturalHeight} at ${i.clientWidth}x${i.clientHeight}`);
        else if (Math.abs(kx - Math.round(kx)) > 0.02) out.push(`uneven pixels ${name(e)} ${i.naturalWidth}x${i.naturalHeight} at ${i.clientWidth}x${i.clientHeight}`);
      }
    }
    if (e.tagName === 'BUTTON' || e.tagName === 'A') {
      if (e.tagName === 'BUTTON' && !(e.textContent ?? '').trim() && !e.getAttribute('aria-label') && !(e as HTMLElement).title) out.push(`button without a name ${name(e)}`);
      if (Math.min(r.width, r.height) < (W < 700 ? 28 : 20)) out.push(`small target ${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    const own = [...e.childNodes].filter(n => n.nodeType === 3 && n.nodeValue!.trim());
    if (!own.length) continue;
    const size = parseFloat(s.fontSize), fam = s.fontFamily.split(',')[0].replace(/"/g, ''), want: Record<string, number> = { Galmuri7: 16, Galmuri9: 20, Galmuri11: 24 };
    if (want[fam] !== size) out.push(`odd type ${name(e)} ${fam} ${size}px`);
    if (Number(s.fontWeight) >= 600 && fam !== 'Galmuri11') out.push(`false bold ${name(e)} ${fam}`);
    if (s.fontStyle === 'italic') out.push(`false italic ${name(e)}`);
    if (s.textOverflow === 'ellipsis' && s.overflow === 'hidden' && e.scrollWidth > e.clientWidth) out.push(`cut with dots ${name(e)}`);
    for (const n of own) {
      const g = document.createRange(); g.selectNodeContents(n);
      for (const q of g.getClientRects()) {
        // the ink of a line is shorter than its box
        const pad = Math.max(0, (q.height - size * 0.8) / 2), r2 = new DOMRect(q.x, q.y + pad, q.width, q.height - pad * 2);
        if (r2.right > W + 1 || r2.left < -1) out.push(`off the screen ${name(e)}`);
        let p: Element | null = e;
        for (; p && p !== top; p = p.parentElement) {
          const ps = getComputedStyle(p); if (ps.position === 'absolute' || ps.position === 'fixed') break;
          const b = p.getBoundingClientRect(), scrolls = /auto|scroll/.test(ps.overflowY);
          if (r2.right > b.right + 1 || r2.left < b.left - 1) { out.push(`wider than its box ${name(e)} in ${name(p)}`); break; }
          if (!scrolls && (r2.bottom > b.bottom + 1 || r2.top < b.top - 1)) { out.push(`taller than its box ${name(e)} in ${name(p)}`); break; }
          if (scrolls) break;
        }
        const v = visible(r2, e.parentElement);
        if (v) texts.push({ e, r: new DOMRect(v[0], v[1], v[2] - v[0], v[3] - v[1]) });
      }
    }
  }
  for (const e of top.querySelectorAll('*')) {
    const s = getComputedStyle(e);
    if (/auto|scroll/.test(s.overflowX) && shown(e) && e.scrollWidth > e.clientWidth + 1 && !/TEXTAREA|INPUT/.test(e.tagName)) out.push(`scrolls sideways ${name(e)} ${e.scrollWidth} in ${e.clientWidth}`);
  }
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j];
    if (a.e === b.e || a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 2 && h > 2) {
      // only when both can be seen there
      const x = Math.max(a.r.left, b.r.left) + w / 2, y = Math.max(a.r.top, b.r.top) + h / 2, hit = document.elementFromPoint(x, y);
      if (hit && (a.e.contains(hit) || hit.contains(a.e)) && (b.e.contains(hit) || hit.contains(b.e))) out.push(`text over text ${name(a.e)} and ${name(b.e)}`);
    }
  }
  return [...new Set(out)];
}
