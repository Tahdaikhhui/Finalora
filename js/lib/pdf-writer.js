// Minimal, genuine PDF 1.4 writer — own code, no dependencies, pure and
// Node-importable (no browser globals). Produces a real document: catalog,
// page tree, per-page content streams (uncompressed, so the bytes stay
// auditable), Helvetica / Helvetica-Bold core fonts with a ToUnicode
// CMap (extraction returns real characters), an Info dictionary
// (Title/Author/Subject/Creator/Producer/CreationDate/ModDate), a correct
// cross-reference table whose offsets are byte offsets, and a trailer.
//
// Character set honesty: core PDF fonts here use WinAnsiEncoding. Text is
// converted with toWinAnsiText(): Latin-1 and WinAnsi punctuation (€ • – —
// ‘ ’ “ ” … ™ etc.) are preserved as single bytes; symbols are
// transliterated (≈ → ~, − → -, → → ->, ✓ → [x]); Greek/Cyrillic letters
// transliterate letter-by-letter (Αθήνα → Athena — readable, not the
// original script; the PDF limitation text says so); Bengali/Devanagari/
// Arabic-Indic/Thai digits become ASCII; accented letters lose marks
// (ā → a, ά → a); combining/invisible marks are dropped (they modify the
// previous character); anything else (CJK, Bengali/Arabic/Hebrew letters,
// emoji) becomes "?" — visible, never silently dropped. Embedding a
// Unicode font was rejected: a subsetted multi-script font is hundreds
// of KB plus a font parser, against this zero-dependency design;
// metadata already carries exact UTF-16BE. Callers that need exact text
// should also offer JSON/HTML, as the Passport does. All offsets are
// computed on the final byte array, so non-ASCII cannot corrupt xref.

export const PDF_PAGE={width:595.28,height:841.89}; // A4, points

const hex=h=>[1,3,5].map(i=>Math.round(parseInt(h.slice(i,i+2),16)/255*1000)/1000);
export const PDF_COLORS={
  ink:hex('#171d26'),muted:hex('#46536a'),accent:hex('#2b34a8'),
  navy:hex('#1b2260'),navySoft:hex('#252e7a'),seal:hex('#b45309'),
  border:hex('#d8d0bf'),paper:hex('#fffdf8'),zebra:hex('#f7f4ee'),
  white:[1,1,1],headerSub:hex('#c9d2f5'),
};
// Status colours match the site's state badges (css/styles.css --ok/--warn/
// --err/--muted, light-theme values so they read on white paper).
export const STATUS_COLORS={
  Passed:{text:hex('#14663c'),background:hex('#e2f2e7')},
  Warning:{text:hex('#7d5000'),background:hex('#fbf0d3')},
  Failed:{text:hex('#a11d1d'),background:hex('#fbe7e7')},
  neutral:{text:hex('#46536a'),background:hex('#eceff4')},
};
export function statusColor(state){
  // hasOwn: '__proto__'/'constructor' must not resolve via Object.prototype
  // (that returned a non-colour object and crashed colour formatting).
  return Object.hasOwn(STATUS_COLORS,state)?STATUS_COLORS[state]:STATUS_COLORS.neutral;
}

// Helvetica / Helvetica-Bold advance widths (units per 1000 em) for ASCII
// 32–126, from the standard AFM metrics, so wrapping and table layout use
// real measurements rather than character-count guesses.
const HELVETICA=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,
  556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,
  722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,
  667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,
  222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,
  260,334,584];
const HELVETICA_BOLD=[278,333,474,556,556,889,722,278,333,333,389,584,278,333,278,278,
  556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,
  722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,
  667,944,667,667,611,333,278,333,474,556,333,556,611,556,611,611,278,611,611,
  278,278,556,278,889,611,611,611,611,389,556,333,611,556,722,556,556,500,334,
  280,334,584];
// Widths for the WinAnsi high bytes we commonly emit.
const HIGH_WIDTHS={128:556,133:1000,145:222,146:191,147:333,148:333,149:350,
  150:556,151:1000,153:1000,160:278,183:278,215:556};

// Unicode punctuation that WinAnsi can represent as one byte.
const WINANSI_SPECIAL={'€':128,'‚':130,'ƒ':131,'„':132,'…':133,'†':134,'‡':135,
  'ˆ':136,'‰':137,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,
  '”':148,'•':149,'–':150,'—':151,'˜':152,'™':153,'š':154,'›':155,'œ':156,
  'ž':158,'Ÿ':159};
// Symbols WinAnsi cannot represent: readable ASCII stand-ins.
const TRANSLITERATE={'≈':'~','−':'-','→':'->','←':'<-','↔':'<->','✓':'[x]',
  '✔':'[x]','☑':'[x]','☐':'[ ]','✗':'[ ]','✘':'[ ]','⚠':'!','★':'*','☆':'*',
  '≤':'<=','≥':'>=','≠':'!=','∞':'infinity','µ':'micro','\u00ad':'-',
  // Dashes/primes/currency WinAnsi lacks: same-meaning stand-ins.
  // (Unicode spaces need no entry: NFKD decomposes them to ' '.)
  '\u2010':'-','\u2011':'-','\u2012':'-','\u2043':'-','\u2032':"'",
  '\u2033':'"','₹':'Rs.','৳':'Tk.','₽':'RUB','₴':'UAH','ł':'l',
  'Ł':'L','đ':'d','Đ':'D','ħ':'h','Ħ':'H','ŋ':'n','Ŋ':'N','ı':'i',
  'ơ':'o','Ơ':'O','ư':'u','Ư':'U'};
// Greek + Cyrillic letter-by-letter transliteration (common scholarly
// values; ъ/ь omitted as in most romanisation). Alphabets are
// contiguous codepoint ranges, so values in alphabet order suffice:
// α–ω (03B1+), Α–Ω (0391+, 03A2 unassigned), а–я (0430+), А–Я (0410+).
const SCRIPT={};
{
  const rows=[
    [0x3B1,'a b g d e z e th i k l m n x o p r s s t y ph ch ps o'],
    [0x391,'A B G D E Z E Th I K L M N X O P R - S T Y Ph Ch Ps O'],
    [0x430,'a b v g d e zh z i y k l m n o p r s t u f kh ts ch sh shch - y - e yu ya'],
    [0x410,'A B V G D E Zh Z I Y K L M N O P R S T U F Kh Ts Ch Sh Shch - Y - E Yu Ya'],
  ];
  for(const [base,values] of rows)
    values.split(' ').forEach((v,i)=>{
      SCRIPT[String.fromCodePoint(base+i)]=v==='-'?'':v;});
  Object.assign(SCRIPT,{'ё':'yo','Ё':'Yo','є':'ye','Є':'Ye','і':'i',
    'І':'I','ї':'yi','Ї':'Yi','ґ':'g','Ґ':'G','ђ':'dj','Ђ':'Dj',
    'ћ':'c','Ћ':'C','џ':'dz','Џ':'Dz','љ':'lj','Љ':'Lj','њ':'nj',
    'Њ':'Nj','ѕ':'dz','Ѕ':'Dz','ў':'u','Ў':'U'});
}
// Digit blocks whose value is unambiguous: Bengali, Devanagari,
// Arabic-Indic, Extended Arabic-Indic, Thai.
const DIGIT_BASES=[0x09E6,0x0966,0x0660,0x06F0,0x0E50];

export function toWinAnsiText(input){
  let out='';
  for(const ch of String(input??'')){
    const cp=ch.codePointAt(0);
    if(ch==='\n'||ch==='\r'){out+='\n';continue;}
    if(ch==='\t'){out+='  ';continue;}
    if(cp>=32&&cp<=126){out+=ch;continue;}
    // 128–159 are the WinAnsi punctuation bytes themselves and 160–255 is
    // Latin-1 == WinAnsi; passing both through keeps this idempotent, so
    // already-converted text (wrapped lines) survives a second pass.
    if(cp>=128&&cp<=255){out+=ch;continue;}
    if(WINANSI_SPECIAL[ch]!==undefined){
      out+=String.fromCharCode(WINANSI_SPECIAL[ch]);continue;}
    if(TRANSLITERATE[ch]!==undefined){out+=TRANSLITERATE[ch];continue;}
    if(SCRIPT[ch]!==undefined){out+=SCRIPT[ch];continue;}
    const digitBase=DIGIT_BASES.find(b=>cp>=b&&cp<=b+9);
    if(digitBase!==undefined){out+=String(cp-digitBase);continue;}
    // Combining marks modify the previous character and invisible
    // format controls join/order it; neither is content of its own,
    // so dropping them keeps the surrounding text readable (a "?"
    // would falsely claim a missing character).
    if((cp>=0x0300&&cp<=0x036F)||(cp>=0x20D0&&cp<=0x20FF)
      ||(cp>=0x200B&&cp<=0x200F)||(cp>=0x202A&&cp<=0x202E)
      ||cp===0x2060||cp===0xFEFF)continue;
    // Decompose (ā → a, ﬁ → fi, ά → α → a); keep only if every part
    // is representable or transliterable.
    const stripped=ch.normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
    const mapped=[...stripped].map(c=>{
      const p=c.codePointAt(0);
      if((p>=32&&p<=126)||(p>=160&&p<=255))return c;
      return SCRIPT[c]??TRANSLITERATE[c]??null;
    });
    if(stripped&&mapped.every(c=>c!==null)){out+=mapped.join('');continue;}
    out+='?'; // honest placeholder, never a silent drop
  }
  return out;
}
// Escaped contents of a PDF literal string (without the parentheses).
export function escapePdfString(input){
  return toWinAnsiText(input).replace(/[\\()]/g,c=>'\\'+c)
    .replace(/[\u0000-\u001f\u007f]/g,c=>{
      const named={'\n':'\\n','\r':'\\r','\t':'\\t'}[c];
      return named||'\\'+c.charCodeAt(0).toString(8).padStart(3,'0');});
}
const pdfString=s=>'('+escapePdfString(s)+')';
// Info-dictionary strings are PDFDocEncoding, not WinAnsi; use UTF-16BE
// hex (with BOM) whenever the text is not plain ASCII so titles/authors
// survive exactly, including scripts the body font cannot represent.
function pdfMetadataString(s){
  const str=String(s??'');
  if(/^[\u0020-\u007e]*$/.test(str))return pdfString(str);
  let hexStr='FEFF';
  for(let i=0;i<str.length;i++)
    hexStr+=str.charCodeAt(i).toString(16).toUpperCase().padStart(4,'0');
  return '<'+hexStr+'>';
}
// ToUnicode CMap: byte code -> Unicode, so copy/paste and text extraction
// return the real characters (—, •, €, …) instead of placeholders.
function toUnicodeCMap(){
  const reverse={};
  for(const [ch,byte] of Object.entries(WINANSI_SPECIAL))reverse[byte]=ch.codePointAt(0);
  const entries=[];
  for(let code=32;code<=255;code++){
    if([129,141,143,144,157].includes(code))continue; // undefined in WinAnsi
    const uni=reverse[code]??code;
    entries.push(`<${code.toString(16).toUpperCase().padStart(2,'0')}> `
      +`<${uni.toString(16).toUpperCase().padStart(4,'0')}>`);
  }
  let blocks='';
  for(let i=0;i<entries.length;i+=100){
    const part=entries.slice(i,i+100);
    blocks+=`${part.length} beginbfchar\n${part.join('\n')}\nendbfchar\n`;
  }
  return '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n'
    +'/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n'
    +'/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n'
    +'1 begincodespacerange\n<00> <FF>\nendcodespacerange\n'
    +blocks
    +'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
}

const charUnits=(cp,bold)=>{
  const widths=bold?HELVETICA_BOLD:HELVETICA;
  return cp>=32&&cp<=126?widths[cp-32]:(HIGH_WIDTHS[cp]??556);
};
export function measureTextWidth(text,size=10,{bold=false}={}){
  let units=0;
  for(const ch of toWinAnsiText(text)){
    const cp=ch.charCodeAt(0);
    if(cp===10)continue;
    units+=charUnits(cp,bold);
  }
  return units*size/1000;
}
// Word-wrap to a point width; over-long words (hashes, URLs) break by
// character so nothing ever overflows its column.
export function wrapText(text,maxWidth,{size=10,bold=false}={}){
  // Hostile geometry must not poison layout: size 0/negative made the
  // glyph-unit limit infinite/negative, maxWidth<=0 broke every word
  // into single characters.
  if(!Number.isFinite(size)||size<=0)size=10;
  if(!Number.isFinite(maxWidth)||maxWidth<=0)maxWidth=10;
  const lines=[];
  for(const para of toWinAnsiText(text).split('\n')){
    const words=para.split(/ +/).filter(Boolean);
    if(!words.length){lines.push('');continue;}
    let line='';
    // Break an over-long word by accumulating character widths once
    // (linear). Re-measuring word.slice(0,n) while decrementing n was
    // quadratic and effectively hung on a long unbroken token (hash/URL
    // run, hostile imported field).
    const pushWord=word=>{
      const limit=maxWidth*1000/size; // in glyph units
      let start=0,units=0;
      for(let i=0;i<word.length;i++){
        const u=charUnits(word.charCodeAt(i),bold);
        if(units+u>limit&&i>start){
          lines.push(word.slice(start,i));
          start=i;units=0;
        }
        units+=u;
      }
      return word.slice(start);
    };
    for(let word of words){
      const candidate=line?line+' '+word:word;
      if(measureTextWidth(candidate,size,{bold})<=maxWidth){line=candidate;continue;}
      if(line)lines.push(line);
      line=pushWord(word);
    }
    if(line||!lines.length)lines.push(line);
  }
  return lines;
}
function fitText(text,maxWidth,size,bold=false){
  const s=toWinAnsiText(text).replace(/\n/g,' ');
  if(measureTextWidth(s,size,{bold})<=maxWidth)return s;
  // Binary search the longest fitting prefix (width grows with length);
  // trimming one char at a time re-measuring was quadratic on long input.
  let lo=1,hi=s.length;
  while(lo<hi){
    const mid=Math.ceil((lo+hi)/2);
    if(measureTextWidth(s.slice(0,mid)+'…',size,{bold})<=maxWidth)lo=mid;
    else hi=mid-1;
  }
  return s.slice(0,lo).trimEnd()+'…';
}

const fmt=n=>{const v=Number(n);const r=Number.isFinite(v)?Math.round(v*100)/100:0;
  return Object.is(r,-0)?'0':String(r);};
const colorOp=(c,stroke=false)=>(Array.isArray(c)?c:[0,0,0]).slice(0,3)
  .map(v=>fmt(Math.min(1,Math.max(0,Number(v)||0)))).join(' ')+(stroke?' RG':' rg');
function pdfDate(value){
  const d=value instanceof Date?value:new Date(value??Date.now());
  const t=isNaN(d)?new Date():d,p=n=>String(n).padStart(2,'0');
  return `D:${t.getUTCFullYear()}${p(t.getUTCMonth()+1)}${p(t.getUTCDate())}`
    +`${p(t.getUTCHours())}${p(t.getUTCMinutes())}${p(t.getUTCSeconds())}Z`;
}
// Latin-1 byte encoding: every char in our assembled document is ≤255 by
// construction (text passed through toWinAnsiText), so charCode == byte.
function latin1Bytes(s){
  const out=new Uint8Array(s.length);
  for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i)&0xFF;
  return out;
}

export function createPdfDocument(options={}){
  const pageW=PDF_PAGE.width,pageH=PDF_PAGE.height;
  const rawMargin=Number(options.margin??48);
  const margin=Math.min(72,Math.max(36,Number.isFinite(rawMargin)?rawMargin:48));
  const left=margin,right=pageW-margin,contentW=right-left;
  const bottomLimit=pageH-54; // footer reserve
  const headerTitle=options.headerTitle?String(options.headerTitle):'';
  const headerSubtitle=options.headerSubtitle?String(options.headerSubtitle):'';
  const footerText=options.footerText?String(options.footerText):'';
  // First-page header band height depends on wrapped title/subtitle.
  const bandTitleLines=headerTitle
    ?wrapText(headerTitle,contentW-84,{size:20,bold:true}).slice(0,2):[];
  const bandSubLines=headerSubtitle
    ?wrapText(headerSubtitle,contentW-84,{size:10.5}).slice(0,2):[];
  const bandH=headerTitle
    ?30+bandTitleLines.length*24+bandSubLines.length*14+16:0;
  const topFor=index=>index===0&&headerTitle?bandH+26:margin+24;

  const pages=[[]];
  let y=topFor(0);
  let activeOps=null; // build() redirects primitives to a scratch list
  const ops=()=>activeOps||pages[pages.length-1];
  const atTop=()=>y<=topFor(pages.length-1)+0.5;
  function newPage(){pages.push([]);y=topFor(pages.length-1);}
  function ensure(height){
    if(y+height>bottomLimit&&!atTop())newPage();
  }
  // Drawing primitives. `top` is measured from the top of the page.
  function rect(x,top,w,h,color){
    ops().push(`${colorOp(color)} ${fmt(x)} ${fmt(pageH-top-h)} ${fmt(w)} ${fmt(h)} re f`);
  }
  function roundedRect(x,top,w,h,r,color){
    const yy=pageH-top-h,k=r*0.5523;
    ops().push(`${colorOp(color)} ${fmt(x+r)} ${fmt(yy)} m `
      +`${fmt(x+w-r)} ${fmt(yy)} l ${fmt(x+w-r+k)} ${fmt(yy)} ${fmt(x+w)} ${fmt(yy+r-k)} ${fmt(x+w)} ${fmt(yy+r)} c `
      +`${fmt(x+w)} ${fmt(yy+h-r)} l ${fmt(x+w)} ${fmt(yy+h-r+k)} ${fmt(x+w-r+k)} ${fmt(yy+h)} ${fmt(x+w-r)} ${fmt(yy+h)} c `
      +`${fmt(x+r)} ${fmt(yy+h)} l ${fmt(x+r-k)} ${fmt(yy+h)} ${fmt(x)} ${fmt(yy+h-r+k)} ${fmt(x)} ${fmt(yy+h-r)} c `
      +`${fmt(x)} ${fmt(yy+r)} l ${fmt(x)} ${fmt(yy+r-k)} ${fmt(x+r-k)} ${fmt(yy)} ${fmt(x+r)} ${fmt(yy)} c f`);
  }
  function line(x1,top,x2,color=PDF_COLORS.border,width=0.7){
    ops().push(`${colorOp(color,true)} ${fmt(width)} w ${fmt(x1)} ${fmt(pageH-top)} m ${fmt(x2)} ${fmt(pageH-top)} l S`);
  }
  function text(x,top,str,{size=10,bold=false,color=PDF_COLORS.ink,align='left',
      width=0,charSpace=0}={}){
    let tx=x;
    if(align==='right')tx=x+width-measureTextWidth(str,size,{bold});
    else if(align==='center')tx=x+(width-measureTextWidth(str,size,{bold}))/2;
    const baseline=pageH-(top+size*0.82);
    // Tc persists in the graphics state across BT/ET, so always set it.
    ops().push(`BT /${bold?'F2':'F1'} ${fmt(size)} Tf ${colorOp(color)}`
      +` ${fmt(charSpace)} Tc`
      +` 1 0 0 1 ${fmt(tx)} ${fmt(baseline)} Tm ${pdfString(str)} Tj ET`);
  }

  const doc={
    get pageCount(){return pages.length;},
    spacer(height=8){ensure(height);y+=height;return doc;},
    pageBreak(){newPage();return doc;},
    rule(color=PDF_COLORS.border){
      ensure(10);line(left,y+4,right,color);y+=10;return doc;},
    heading(str,{level=1}={}){
      const size=level===1?15:level===2?12:10.5;
      const leading=size*1.25;
      if(!atTop())y+=level===1?16:12;
      ensure(leading+(level===1?10:4)+14); // keep with following content
      for(const ln of wrapText(str,contentW,{size,bold:true})){
        ensure(leading);
        text(left,y,ln,{size,bold:true,
          color:level===1?PDF_COLORS.navy:PDF_COLORS.ink});
        y+=leading;
      }
      if(level===1){
        rect(left,y+2,30,2.6,PDF_COLORS.seal);
        line(left+30,y+3.3,right,PDF_COLORS.border,0.8);
        y+=11;
      }else y+=4;
      return doc;
    },
    paragraph(str,{size=10,leading=size*1.45,color=PDF_COLORS.ink,bold=false,
        indent=0,spaceAfter=7}={}){
      if(!Number.isFinite(size)||size<=0)size=10;
      if(!Number.isFinite(leading)||leading<=0)leading=size*1.45;
      for(const ln of wrapText(str,contentW-indent,{size,bold})){
        ensure(leading);
        if(ln)text(left+indent,y,ln,{size,bold,color});
        y+=leading;
      }
      y+=spaceAfter;return doc;
    },
    bullet(str,{size=10,leading=size*1.45,color=PDF_COLORS.ink,marker='•',
        markerColor=PDF_COLORS.accent,indent=16,spaceAfter=3}={}){
      if(!Number.isFinite(size)||size<=0)size=10;
      if(!Number.isFinite(leading)||leading<=0)leading=size*1.45;
      const lines=wrapText(str,contentW-indent,{size});
      lines.forEach((ln,i)=>{
        ensure(leading);
        if(i===0)text(left+2,y,marker,{size,bold:true,color:markerColor});
        if(ln)text(left+indent,y,ln,{size,color});
        y+=leading;
      });
      y+=spaceAfter;return doc;
    },
    // Label/value rows; long values chunk across pages with the label shown
    // on the first chunk only.
    keyValues(pairs,{labelWidth=148,size=9.5,leading=13.5}={}){
      if(!Number.isFinite(size)||size<=0)size=9.5;
      if(!Number.isFinite(leading)||leading<=0)leading=13.5;
      for(const [label,value] of pairs){
        const lines=wrapText(value??'—',contentW-labelWidth-12,{size:size+0.5});
        let i=0,first=true;
        while(i<lines.length||first){
          ensure(leading+5);
          const fit=Math.max(1,Math.floor((bottomLimit-y-5)/leading));
          const take=lines.slice(i,i+fit);
          if(first)text(left,y+1,label,{size,bold:true,color:PDF_COLORS.muted});
          take.forEach((ln,j)=>{
            if(ln)text(left+labelWidth+12,y+j*leading,ln,{size:size+0.5});});
          y+=Math.max(take.length,1)*leading+5;
          i+=take.length;first=false;
          if(i<lines.length)newPage();
        }
        line(left,y-2.5,right,PDF_COLORS.border,0.5);
      }
      y+=6;return doc;
    },
    // Row of summary stat boxes (max 4 per row), tinted by status.
    statRow(stats){
      const perRow=4,gap=8;
      for(let s=0;s<stats.length;s+=perRow){
        const row=stats.slice(s,s+perRow);
        const w=(contentW-gap*(row.length-1))/row.length,h=52;
        ensure(h+10);
        row.forEach((stat,i)=>{
          const x=left+i*(w+gap);
          const c=stat.status?statusColor(stat.status):null;
          roundedRect(x,y,w,h,5,c?c.background:PDF_COLORS.zebra);
          rect(x,y,w,3,c?c.text:PDF_COLORS.accent);
          text(x+10,y+9,String(stat.value),{size:16,bold:true,
            color:c?c.text:PDF_COLORS.navy});
          wrapText(String(stat.label).toUpperCase(),w-16,{size:7.5,bold:true})
            .slice(0,2).forEach((ln,j)=>text(x+10,y+31+j*9,ln,
              {size:7.5,bold:true,color:PDF_COLORS.muted}));
        });
        y+=h+10;
      }
      return doc;
    },
    callout(str,{status='Warning',title='',size=9.5,leading=13.5}={}){
      if(!Number.isFinite(size)||size<=0)size=9.5;
      if(!Number.isFinite(leading)||leading<=0)leading=13.5;
      const c=statusColor(status),pad=11;
      const lines=[...(title?wrapText(title,contentW-pad*2-4,{size,bold:true}):[]),
        ...wrapText(str,contentW-pad*2-4,{size})];
      let i=0;
      while(i<lines.length){
        ensure(leading+pad);
        const fit=Math.max(1,Math.floor((bottomLimit-y-pad*1.4)/leading));
        const take=lines.slice(i,i+fit),h=take.length*leading+pad*1.4;
        roundedRect(left,y,contentW,h,5,c.background);
        rect(left,y,3.5,h,c.text);
        take.forEach((ln,j)=>text(left+pad+4,y+pad*0.7+j*leading,ln,
          {size,bold:!!title&&i+j===0,color:PDF_COLORS.ink}));
        y+=h+9;i+=take.length;
        if(i<lines.length)newPage();
      }
      return doc;
    },
    // columns: [{label,width(pt, scaled to content width),align}]
    // rows: cells are strings, or {text,bold,color,status} / {pill:'Passed'}
    // for a status pill. Header repeats on every page the table spans; a
    // row taller than the remaining space splits by line, never overflows.
    table({columns,rows,fontSize=9,leading=12.5}={}){
      if(!columns?.length||!rows?.length)return doc;
      // Negative/huge leading made fit<1 forever: newPage+header in an
      // unbounded loop. Clamp to layout-sane values.
      if(!Number.isFinite(fontSize)||fontSize<=0)fontSize=9;
      fontSize=Math.min(fontSize,72);
      if(!Number.isFinite(leading)||leading<=0)leading=fontSize*1.4;
      leading=Math.min(leading,100);
      const colW=c=>{const w=Number(c?.width);return Number.isFinite(w)&&w>0?w:100;};
      const total=columns.reduce((s,c)=>s+colW(c),0);
      const cols=columns.map(c=>({...c,w:colW(c)/total*contentW}));
      const padX=7,padY=5;
      const drawHeader=()=>{
        // Cap header lines: an over-long label in a narrow column made
        // the header taller than a page, so rows never fit and the
        // page/header loop never progressed.
        const wrapped=cols.map(c=>wrapText(String(c.label).toUpperCase(),
          c.w-padX*2,{size:8,bold:true}).slice(0,3));
        const h=Math.max(...wrapped.map(w=>w.length))*10.5+padY*2;
        ensure(h+leading+padY*2);
        rect(left,y,contentW,h,PDF_COLORS.navy);
        let x=left;
        cols.forEach((c,i)=>{
          wrapped[i].forEach((ln,j)=>text(x+padX,y+padY+j*10.5,ln,
            {size:8,bold:true,color:PDF_COLORS.white}));
          x+=c.w;
        });
        y+=h;
      };
      drawHeader();
      rows.forEach((row,rowIndex)=>{
        const cells=cols.map((c,i)=>{
          const raw=row[i]??'';
          const cell=typeof raw==='object'?raw:{text:raw};
          const lines=cell.pill?[cell.pill]
            :wrapText(cell.text??'',c.w-padX*2,
              {size:fontSize,bold:!!cell.bold});
          return {...cell,lines};
        });
        let done=0;
        const maxLines=Math.max(...cells.map(c=>c.lines.length),1);
        while(done<maxLines){
          const fit=Math.floor((bottomLimit-y-padY*2)/leading);
          if(fit<1){newPage();drawHeader();continue;}
          const take=Math.min(maxLines-done,fit);
          const h=take*leading+padY*2;
          if(rowIndex%2===1)rect(left,y,contentW,h,PDF_COLORS.zebra);
          let x=left;
          cells.forEach((cell,i)=>{
            const c=cols[i];
            if(cell.pill&&done===0){
              const sc=statusColor(cell.pill);
              const label=fitText(cell.pill,c.w-padX*2-12,8.5,true);
              const pw=measureTextWidth(label,8.5,{bold:true})+14;
              roundedRect(x+padX,y+padY-1.5,pw,15,7,sc.background);
              text(x+padX,y+padY+1.2,label,{size:8.5,bold:true,
                color:sc.text,align:'center',width:pw});
            }else if(!cell.pill){
              const color=cell.status?statusColor(cell.status).text
                :(cell.color||PDF_COLORS.ink);
              cell.lines.slice(done,done+take).forEach((ln,j)=>{
                if(!ln)return;
                text(x+padX,y+padY+j*leading,ln,{size:fontSize,
                  bold:!!cell.bold,color,
                  align:c.align==='right'?'right':'left',
                  width:c.w-padX*2});
              });
            }
            if(i>0)ops().push(`${colorOp(PDF_COLORS.border,true)} 0.5 w `
              +`${fmt(x)} ${fmt(pageH-y)} m ${fmt(x)} ${fmt(pageH-y-h)} l S`);
            x+=c.w;
          });
          y+=h;done+=take;
          line(left,y,right,PDF_COLORS.border,0.6);
          if(done<maxLines){newPage();drawHeader();}
        }
      });
      y+=10;return doc;
    },
    build(){
      const total=pages.length;
      const pageOps=pages.map((page,index)=>{
        const extra=[];
        activeOps=extra; // reuse primitives against a scratch list
        if(index===0&&headerTitle){
          rect(0,0,pageW,bandH,PDF_COLORS.navy);
          rect(0,bandH-4,pageW*0.62,4,PDF_COLORS.seal);
          rect(pageW*0.62,bandH-4,pageW*0.38,4,hex('#0b6e63'));
          text(left,16,'FINALORA',{size:8.5,bold:true,
            color:PDF_COLORS.headerSub,charSpace:2.4});
          let ty=30;
          for(const ln of bandTitleLines){
            text(left,ty,ln,{size:20,bold:true,color:PDF_COLORS.white});
            ty+=24;
          }
          for(const ln of bandSubLines){
            text(left,ty+2,ln,{size:10.5,color:PDF_COLORS.headerSub});
            ty+=14;
          }
          // Seal: amber ring with an F, echoing the site logo.
          const cx=right-26,cyTop=bandH/2,r=21,k=r*0.5523,cy=pageH-cyTop;
          extra.push(`${colorOp(PDF_COLORS.seal,true)} 2 w `
            +`${fmt(cx+r)} ${fmt(cy)} m ${fmt(cx+r)} ${fmt(cy+k)} ${fmt(cx+k)} ${fmt(cy+r)} ${fmt(cx)} ${fmt(cy+r)} c `
            +`${fmt(cx-k)} ${fmt(cy+r)} ${fmt(cx-r)} ${fmt(cy+k)} ${fmt(cx-r)} ${fmt(cy)} c `
            +`${fmt(cx-r)} ${fmt(cy-k)} ${fmt(cx-k)} ${fmt(cy-r)} ${fmt(cx)} ${fmt(cy-r)} c `
            +`${fmt(cx+k)} ${fmt(cy-r)} ${fmt(cx+r)} ${fmt(cy-k)} ${fmt(cx+r)} ${fmt(cy)} c S`);
          text(cx-26,cyTop-11,'F',{size:20,bold:true,
            color:PDF_COLORS.white,align:'center',width:52});
        }else if(headerTitle){
          text(left,margin-8,fitText(headerTitle.toUpperCase(),
            contentW*0.6,8.5,true),
            {size:8.5,bold:true,color:PDF_COLORS.muted,charSpace:1.6});
          if(headerSubtitle)text(left,margin-8,
            fitText(headerSubtitle,contentW*0.38,8.5),
            {size:8.5,color:PDF_COLORS.muted,align:'right',width:contentW});
          line(left,margin+6,right,PDF_COLORS.border,0.8);
        }
        line(left,pageH-40,right,PDF_COLORS.border,0.8);
        if(footerText)text(left,pageH-34,
          fitText(footerText,contentW-90,8),{size:8,color:PDF_COLORS.muted});
        text(left,pageH-34,`Page ${index+1} of ${total}`,
          {size:8,color:PDF_COLORS.muted,align:'right',width:contentW});
        activeOps=null;
        return [...extra,...page];
      });

      // Object layout: 1 catalog, 2 pages, 3/4 fonts, 5 ToUnicode CMap,
      // 6 info, then page/content pairs.
      const firstPageObj=7;
      const pageObj=i=>firstPageObj+i*2,contentObj=i=>firstPageObj+i*2+1;
      const objects=new Map();
      objects.set(1,'<< /Type /Catalog /Pages 2 0 R >>');
      objects.set(2,`<< /Type /Pages /Kids [${pageOps.map((_,i)=>
        `${pageObj(i)} 0 R`).join(' ')}] /Count ${total} >>`);
      // Explicit Differences so every high byte names its glyph: viewers
      // render — • € etc. unambiguously and extractors can map them back.
      const encoding='<< /Type /Encoding /BaseEncoding /WinAnsiEncoding '
        +'/Differences [128 /Euro /.notdef /quotesinglbase /florin /quotedblbase /ellipsis /dagger /daggerdbl /circumflex /perthousand /Scaron /guilsinglleft /OE /.notdef /Zcaron /.notdef /.notdef /quoteleft /quoteright /quotedblleft /quotedblright /bullet /endash /emdash /tilde /trademark /scaron /guilsinglright /oe /.notdef /zcaron /Ydieresis /space /exclamdown /cent /sterling /currency /yen /brokenbar /section /dieresis /copyright /ordfeminine /guillemotleft /logicalnot /hyphen /registered /macron /degree /plusminus /twosuperior /threesuperior /acute /mu /paragraph /periodcentered /cedilla /onesuperior /ordmasculine /guillemotright /onequarter /onehalf /threequarters /questiondown /Agrave /Aacute /Acircumflex /Atilde /Adieresis /Aring /AE /Ccedilla /Egrave /Eacute /Ecircumflex /Edieresis /Igrave /Iacute /Icircumflex /Idieresis /Eth /Ntilde /Ograve /Oacute /Ocircumflex /Otilde /Odieresis /multiply /Oslash /Ugrave /Uacute /Ucircumflex /Udieresis /Yacute /Thorn /germandbls /agrave /aacute /acircumflex /atilde /adieresis /aring /ae /ccedilla /egrave /eacute /ecircumflex /edieresis /igrave /iacute /icircumflex /idieresis /eth /ntilde /ograve /oacute /ocircumflex /otilde /odieresis /divide /oslash /ugrave /uacute /ucircumflex /udieresis /yacute /thorn /ydieresis] >>';
      objects.set(3,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica '
        +`/Encoding ${encoding} /ToUnicode 5 0 R >>`);
      objects.set(4,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold '
        +`/Encoding ${encoding} /ToUnicode 5 0 R >>`);
      const cmap=toUnicodeCMap();
      objects.set(5,`<< /Length ${latin1Bytes(cmap).length} >>\nstream\n${cmap}\nendstream`);
      const created=pdfDate(options.createdAt);
      objects.set(6,'<< /Title '+pdfMetadataString(options.title||headerTitle||'Finalora report')
        +' /Author '+pdfMetadataString(options.author||'Finalora')
        +(options.subject?' /Subject '+pdfMetadataString(options.subject):'')
        +' /Creator '+pdfMetadataString(options.creator||'Finalora')
        +' /Producer '+pdfMetadataString('Finalora PDF writer (no dependencies)')
        +` /CreationDate (${created}) /ModDate (${created}) >>`);
      pageOps.forEach((page,i)=>{
        objects.set(pageObj(i),'<< /Type /Page /Parent 2 0 R '
          +`/MediaBox [0 0 ${fmt(pageW)} ${fmt(pageH)}] `
          +`/Contents ${contentObj(i)} 0 R `
          +'/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>');
        const stream=page.join('\n');
        objects.set(contentObj(i),
          `<< /Length ${latin1Bytes(stream).length} >>\nstream\n${stream}\nendstream`);
      });

      // Assemble on bytes so xref offsets are true byte offsets even when
      // content contains high WinAnsi bytes.
      const chunks=[];let length=0;
      const push=s=>{const b=latin1Bytes(s);chunks.push(b);length+=b.length;};
      push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
      const offsets=new Map();
      const count=firstPageObj+total*2-1;
      for(let n=1;n<=count;n++){
        offsets.set(n,length);
        push(`${n} 0 obj\n${objects.get(n)}\nendobj\n`);
      }
      const xrefAt=length;
      let xref=`xref\n0 ${count+1}\n0000000000 65535 f \n`;
      for(let n=1;n<=count;n++)
        xref+=String(offsets.get(n)).padStart(10,'0')+' 00000 n \n';
      push(xref);
      push(`trailer\n<< /Size ${count+1} /Root 1 0 R /Info 6 0 R >>\n`
        +`startxref\n${xrefAt}\n%%EOF\n`);
      const out=new Uint8Array(length);
      let at=0;for(const b of chunks){out.set(b,at);at+=b.length;}
      return out;
    },
  };
  return doc;
}
