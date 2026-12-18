// Original procedural SVG geometry. Logo: three refining facets converging to a
// completion point — rough asset -> refined -> delivered. Distinct studio marks.
const svg=(inner,label)=>`<svg viewBox="0 0 64 64" role="img" aria-label="${label}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;
export const logoSvg=(size=40)=>`<svg width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Finalora logo" fill="none">
<path d="M10 8 L34 8 L26 32 L10 32 Z" fill="var(--logo-a,#b3541e)" opacity=".55"/>
<path d="M38 8 L54 8 L46 32 L30 32 Z" fill="var(--logo-b,#33526e)" opacity=".8"/>
<path d="M26 36 L46 36 L36 56 Z" fill="var(--logo-c,#1f6f6b)"/>
<circle cx="36" cy="56" r="3.2" fill="var(--logo-c,#1f6f6b)"/></svg>`;
export const STUDIO_ICONS={
 // cinematic frame: aperture corners + play facet
 video:svg('<path d="M8 20 V10 H20 M44 10 H56 V20 M56 44 V54 H44 M20 54 H8 V44"/><path d="M27 22 L44 32 L27 42 Z" fill="currentColor" stroke="none"/>','Video Lab'),
 // optical layers: offset rounded rectangles + lens circle
 image:svg('<rect x="8" y="16" width="36" height="36" rx="4" opacity=".45"/><rect x="20" y="8" width="36" height="36" rx="4"/><circle cx="38" cy="26" r="7"/><path d="M24 40 L34 31 L42 38 L48 33 L52 40"/>','Image Studio'),
 // acoustic waveform: varied vertical bars on a baseline
 audio:svg('<path d="M10 32 V32 M18 24 V40 M26 14 V50 M34 20 V44 M42 10 V54 M50 26 V38" stroke-width="4"/>','Audio Lab'),
 // typography structure: baseline rules + caption block
 caption:svg('<path d="M10 14 H54 M10 50 H54" opacity=".5"/><rect x="14" y="24" width="36" height="16" rx="3"/><path d="M20 30 H44 M20 36 H36" stroke-width="3.5"/>','Caption Studio'),
 // folded paper sculpture
 document:svg('<path d="M18 6 H40 L52 18 V58 H18 Z"/><path d="M40 6 V18 H52"/><path d="M26 32 H44 M26 42 H44 M26 52 H36" opacity=".6"/>','Document Lab'),
 // engineered archive: stacked trays + seal
 delivery:svg('<path d="M12 22 L32 12 L52 22 L32 32 Z"/><path d="M12 32 L32 42 L52 32 M12 42 L32 52 L52 42"/><circle cx="32" cy="22" r="3" fill="currentColor" stroke="none"/>','Delivery Studio'),
};
export const icon=(name)=>STUDIO_ICONS[name]||'';
