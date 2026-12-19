// Tiny shell-critical formatting helpers. Kept separate from
// lib/text.js so js/ui.js (homepage graph) does not drag the whole
// text/rename/readability module onto the homepage (Round 33).
// lib/text.js re-exports formatBytes, so existing importers and
// function identity are unchanged.
export function formatBytes(n){
  if(!Number.isFinite(n)) return '—';
  const u=['B','KB','MB','GB','TB']; let i=0,v=Math.abs(n);
  while(v>=1024&&i<u.length-1){v/=1024;i++;}
  return `${(n<0?'-':'')}${v>=100||i===0?v.toFixed(0):v.toFixed(1)} ${u[i]}`;
}
// Caps are MiB: >=1024 renders as GiB (8192 -> "8 GiB").
export function formatLimitMB(mb){
  mb=Number(mb);
  if(!Number.isFinite(mb)||mb<=0)return '—';
  const v=mb>=1024?mb/1024:mb;
  return `${Number.isInteger(v)?v:v.toFixed(1)} ${mb>=1024?'GiB':'MB'}`;
}
