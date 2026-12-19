// Original procedural SVG geometry: logo facets converge to a completion
// point; one silhouette per studio material, never one shape recoloured.
// Decorative (adjacent labels name them): aria-hidden, unfocusable;
// interpolated values escaped/clamped anyway.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Layered geometry: offset ghost copy behind the face = extruded depth.
const svg=(inner,label)=>`<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-icon="${esc(label)}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><g transform="translate(2.6 2.6)" opacity=".32">${inner}</g><g>${inner}</g></svg>`;
export const logoSvg=(size=40)=>{
  const s=Math.min(256,Math.max(8,Number(size)||40));
  return `<svg width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none">
<path d="M10 8 L34 8 L26 32 L10 32 Z" fill="var(--logo-a,#2b34a8)" opacity=".92"/>
<path d="M38 8 L54 8 L46 32 L30 32 Z" fill="var(--logo-b,#b93a10)"/>
<path d="M26 36 L46 36 L36 56 Z" fill="var(--logo-c,#0b6e63)"/>
<circle cx="36" cy="56" r="3.4" fill="var(--logo-seal,#b45309)"/></svg>`;};
// Half-filled disc: unambiguous at small sizes (replaces the clipped ◐ glyph).
export const themeIconSvg=`<svg class="btn-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none"/></svg>`;
export const searchIconSvg=`<svg class="btn-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>`;
export const STUDIO_ICONS={
 // obsidian optical glass: cinematic frame corners + aperture hexagon + play facet
 video:svg('<path d="M8 20 V10 H20 M44 10 H56 V20 M56 44 V54 H44 M20 54 H8 V44"/><path d="M32 18 L44 25 V39 L32 46 L20 39 V25 Z" opacity=".55"/><path d="M28 26 L39 32 L28 38 Z" fill="currentColor" stroke="none"/>','Video Lab'),
 // satin ceramic + pigment: overlapping optical layers, lens, pigment dot
 image:svg('<rect x="8" y="18" width="34" height="34" rx="6" opacity=".45"/><rect x="22" y="8" width="34" height="34" rx="6"/><circle cx="39" cy="24" r="6"/><path d="M26 38 L34 30 L41 36 L47 31 L52 38"/><circle cx="16" cy="14" r="3.4" fill="currentColor" stroke="none"/>','Image Studio'),
 // anodized titanium: dimensional waveform bars of varied height on a baseline
 audio:svg('<path d="M8 56 H56" opacity=".5"/><path d="M14 44 V32 M23 50 V22 M32 54 V14 M41 48 V26 M50 42 V34" stroke-width="4.5"/>','Audio Lab'),
 // porcelain + ink: architectural type block, ruled lines, signal bar
 caption:svg('<path d="M10 12 H54 M10 52 H54" opacity=".5"/><rect x="13" y="21" width="38" height="18" rx="2"/><path d="M19 28 H45 M19 34 H36" stroke-width="3.5"/><rect x="13" y="43" width="14" height="4.5" fill="currentColor" stroke="none"/>','Caption Studio'),
 // folded paper + graphite: precision fold, text rules, stamp ring
 document:svg('<path d="M18 6 H40 L52 18 V58 H18 Z"/><path d="M40 6 V18 H52"/><path d="M26 28 H44 M26 37 H44" opacity=".6"/><circle cx="41" cy="48" r="6.5"/><path d="M38.5 48 L40.5 50 L44 45.5" stroke-width="2.6"/>','Document Lab'),
 // engineered polymer: stacked archive trays + amber-seal check
 delivery:svg('<path d="M12 20 L32 11 L52 20 L32 29 Z"/><path d="M12 31 L32 40 L52 31 M12 42 L32 51 L52 42"/><circle cx="32" cy="20" r="6" fill="currentColor" stroke="none" opacity=".28"/><path d="M28.5 20 L31 22.5 L36 17.5" stroke-width="2.8"/>','Delivery Studio'),
};
export const icon=(name)=>Object.hasOwn(STUDIO_ICONS,name)?STUDIO_ICONS[name]:''; // hasOwn: '__proto__' etc. must not resolve via Object.prototype
