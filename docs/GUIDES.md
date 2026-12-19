# Finalora guides — studios, workflows and the Publishing Passport

Finalora has **75 tools in six studios** — Video Lab (V01–V12), Image Studio
(I01–I15), Audio Lab (A01–A12), Caption Studio (C01–C12), Document Lab
(D01–D12) and Delivery Studio (E01–E12) — plus the Publishing Passport for
project-level quality control. Everything runs locally in your browser: no
account, no uploads, no tracking. Document Lab PDF handling loads
pdf-lib/pdf.js **library code** from this site itself (vendored and
hash-pinned in the repository) when a tool actually needs it — no
third-party origin is contacted. Your files are never sent anywhere.

These guides describe only what the tools really do today. Where a browser
cannot do something — read a video codec tag, encode MP3, export a
frame-accurate MP4 trim — Finalora says so instead of faking it, and so do
these guides. Tool codes (V06, A11, …) are searchable: press Ctrl/Cmd+K in
the app and type the code.

## How to read limits and formats

- Every tool card and tool page states its formats and a **per-file size
  limit** (for example ≤500 MB for video tools, ≤5 MB for caption tools).
  Limits protect your browser from running out of memory; they are not
  paywalls. A file over the limit is refused with a message — nothing is
  uploaded either way.
- Some tools also have **total** guards on top of the per-file limit, stated
  in the tool: for example batch image output (I05), PDF merge input (D02),
  PDF split output (D03), renamed-file ZIPs (E01) and delivery ZIPs (E08)
  are capped at 200 MB in total.
- Format lists name what the tool is designed for. Video and audio decoding
  ultimately depends on your browser: a container your browser cannot decode
  (some MOV/HEVC files, for instance) will be reported as undecodable, not
  guessed at. Image tools accept what your browser can decode (PNG, JPEG,
  WebP, GIF, BMP, and AVIF where supported) and export JPEG, PNG or WebP —
  if the browser cannot encode the format you picked, the tool errors rather
  than handing back a mislabelled file.
- Publishing presets (V04, Passport, checklists) are **Finalora guidance,
  versioned and dated** — preparation help, not platform policy and never a
  guarantee of acceptance, monetisation or copyright compliance.

## Video Lab (V01–V12)

For inspecting a master before upload and pulling stills from it. Per-file
limit 500 MB. Finalora does **not** re-encode or edit your video here, with
one exception (V10, below): geometry tools show you the numbers and preview
stills so you can make the real edit in your editor.

**Check a master before publishing**

1. **V01 Video Metadata Inspector** — container, duration, resolution,
   aspect, size, average bitrate. Codec and frame rate are not exposed by
   standard browser APIs and are reported as not exposed, never guessed;
   use a desktop probe (e.g. ffprobe) if you need them.
2. **V02 Resolution Analyzer / V03 Aspect Ratio Checker** — how the frame
   fits common presets; V03 shows centre-crop geometry and can export a
   cropped still frame so you can see whether faces/text survive.
3. **V04 Publishing Specification Checker** — checks against the versioned
   Finalora guidance presets. Codec/frame-rate checks are not possible from
   browser APIs and are not faked.
4. **V09 Bitrate Estimator** — average bitrate from size ÷ duration, with
   the maths shown; the video/audio split uses your stated assumptions.
   **V11 Size Estimator** works the other way (duration + bitrates → size,
   or target size → required bitrate); no file is required.
5. **V12 Video Technical Report** — downloadable JSON/Markdown record of the
   measured characteristics and their limitations.

**Frames, thumbnails, contact sheets**

- **V05 Frame Extractor** — extract a frame at a timestamp as PNG/JPEG, with
  frame-stepping at a frame rate *you declare* (browsers seek
  approximately, so stepping is not claimed frame-accurate) and output
  scaling.
- **V06 Video Frame Thumbnail Exporter** — extract a frame from your
  video (no artwork is generated), add optional title text, and
  export a fixed **1280×720 JPEG**. Text-safe guides and the approximate
  duration-badge zone show in preview only and are never drawn into the
  export. A source narrower than 1280 px is upscaled and the tool says so.
- **V07 Contact Sheet** — a chronological grid of 2–60 sampled frames
  (JPEG/PNG), optionally from a window of the video (e.g. 10%–90% to skip
  intro/outro).
- **V08 Safe Zone Visualizer** — configurable overlay guides (vertical
  short-form UI approximation, broadcast title/action-safe, …) over your
  video. Guides are approximations; platform interfaces change.

**V10 Segment Exporter — read this before relying on it**

V10 re-records playback in **real time** through MediaRecorder. It is not
frame-accurate, it re-encodes, a 3-minute segment takes 3 minutes, and
segments are capped at 10 minutes. The output format is whatever encoder
your browser offers (usually WebM; MP4 where the browser's MediaRecorder
supports it) — the tool states which before you start. Where MediaRecorder
or captureStream is unavailable you get a clear unsupported message, not a
fake export. **MP4 export via WebCodecs is not enabled in this build**; the
tool's engine panel shows what your browser exposes and labels that path as
not yet available. For frame-accurate trimming, use a desktop editor.

## Image Studio (I01–I15)

Real canvas re-encoding on your device. Most tools: 50 MB per file (I05 and
I14: 25 MB per file). Exports are JPEG, PNG or WebP. Animated GIF/WebP
becomes a still first frame. Very large images are guarded (100 MP decode
guard; canvas outputs capped) with a plain-language refusal.

**Prepare an image for publishing**

1. **I07 Thumbnail Technical Analyzer** — dimensions, aspect, size and
   1280×720/2 MB/640 px guidance checks. Technical only; it cannot judge
   click appeal or policy compliance.
2. **I06 Thumbnail Preview Simulator** — the image at realistic desktop and
   mobile thumbnail sizes, light/dark feed backgrounds, optional grayscale
   contrast check and custom width; downloadable simulation sheet.
3. **I03 Resizer** (pixels/percentage, aspect lock) and **I04 Cropper**
   (numeric + preset ratios such as 16:9, 1:1, 4:5, 9:16, live preview).
4. **I01 Compressor** — re-encode at adjustable quality with measured byte
   savings, or compress to a target size (JPEG/WebP only; measured trial
   encodes search for the highest quality at or under the target, capped at
   20 MP). **I15 Size Estimator** trial-encodes at several qualities so you
   can choose before committing. **I02 Format Converter** converts between
   PNG/JPEG/WebP by real re-encoding.
5. **I11 Comparison Studio** — before/after slider to verify a processed
   version against the original.

**Privacy and finishing**

- **I08 Metadata Inspector** — file facts plus PNG chunks / JPEG segments /
  basic EXIF tags found. GPS is reported as present/absent only, never as
  coordinates.
- **I09 Metadata Remover** — re-encodes pixels only, dropping EXIF (incl.
  GPS), XMP, comments and embedded colour profile. JPEG output composites
  transparency onto a background you choose; PNG/WebP keep transparency.
  Verify the result with I08 if in doubt. Note the colour-profile drop can
  shift colours in wide-gamut images — compare with I11.
- **I12 Rotation and Flip**, **I13 Watermark Studio** (text or logo image,
  opacity/position/scale; a watermark is not proof of ownership),
  **I10 Color Palette Extractor** (palette sampled from actual pixels, with
  WCAG contrast for text on each swatch; TXT/CSS/JSON exports),
  **I14 Contact Sheet** (grid composition of several images).
- **I05 Batch Image Processor** — apply format/quality/max-width to many
  images and download one ZIP. That ZIP is a **store-only archive**
  (organised, not compressed), total output capped at 200 MB, and any
  per-image failures are listed rather than hidden.

## Audio Lab (A01–A12)

Measurement first, gentle fixes second. Per-file limit 100 MB. Audio is
decoded by your browser (Web Audio), so results describe the
**browser-decoded signal**: the browser may resample to its audio-device
rate, and original codec tags / original sample rate are not exposed and
not guessed. Every export is **WAV (PCM)** — MP3/AAC encoding is not
available in standard browser APIs and is not offered or faked. WAV is
uncompressed, so exports are large; tools state the expected size.

**QC a voice recording or podcast episode**

1. **A01 Metadata Inspector** — duration, decoded sample rate, channels,
   container facts.
2. **A02 Waveform Visualizer** — waveform from decoded samples, windowed
   views, PNG export.
3. **A03 Peak Analyzer** — sample peak per channel in dBFS. This is sample
   peak, **not true-peak**: inter-sample peaks can be higher after
   conversion, which is why −1 dBFS is a common delivery ceiling.
4. **A04 Clipping Detector** — samples at/near full scale across thresholds,
   with the method explained; loud mastering near −1 dBFS is context, not
   automatically clipping.
5. **A05 Silence Detector** — regions below your amplitude threshold and
   minimum length (e.g. long pauses, dead air at the head/tail). It reports
   regions; it does not remove them for you.
6. **A06 Channel Analyzer** — mono/stereo balance, correlation, per-channel
   RMS, DC offset and mono fold-down behaviour.
7. **A11 Loudness Analyzer** — integrated/momentary/short-term loudness per
   **ITU-R BS.1770** (K-weighting + absolute/relative gating), plus RMS and
   sample peak. It is a real BS.1770 implementation, unit-tested against
   EBU Tech 3341-style reference signals — but it is **not a certified
   broadcast meter**, and it measures the browser-decoded signal. Confirm
   delivery-spec compliance with a validated meter where a spec requires
   one. (The Publishing Passport measures the same BS.1770 integrated LUFS
   from decoded audio; legacy projects may carry a labelled RMS-based
   estimate instead.)
8. **A12 Audio Quality Report** — structured JSON inspection report
   including the loudness method and limitations.

**Fixes (all export WAV)**

- **A07 Normalization** — *peak* normalization to a target dBFS, plus
  classical-DSP voice-enhance / noise-reduction modes (not AI source
  separation). It does not measure or match loudness (LUFS); measure in
  A11 first, then decide.
- **A08 Trimmer** — export a selected segment as WAV, with edge fades.
- **A09 Fade Studio** — fade-in/out, linear, equal-power or S-curve,
  16/24-bit WAV.
- **A10 Audio to WAV Converter** — decode and export WAV only at 16/24-bit, keep or
  mix down to mono, keep or resample the rate (browser resampler, or a
  labelled linear-interpolation fallback). No MP3/AAC output.

## Caption Studio (C01–C12)

SRT and WebVTT only — Finalora does not transcribe audio or generate
captions from speech. Per-file limit 5 MB; you can also paste subtitle text
instead of choosing a file. Meaning is never rewritten for you: structural
fixes are shown before they are applied, and text edits are yours.

**QC captions before upload**

1. **C01 SRT Validator / C02 WebVTT Validator** — structure, timestamps,
   sequence numbering / WEBVTT header and cue syntax, with a downloadable
   validation report. Structural validation only; caption meaning is not
   judged.
2. **C07 Overlap Detector** — overlapping or invalid cue ranges, with an
   optional fix that trims cue end times to 40 ms before the next cue
   (text and start times untouched).
3. **C05 Reading-Speed Analyzer** — characters-per-second per cue against a
   limit you choose (guidance presets included), flagging dense captions.
4. **C06 Line-Length Checker** — lines over your configurable limit, with an
   optional rewrap that changes line breaks only (words, order and timing
   untouched; a single word longer than the limit stays whole).
5. **C12 Quality Report** — measured findings and verdict for one file, or
   batch validation when you choose several files.

**Convert, shift, edit, repair, merge**

- **C03 Converter** — SRT ↔ WebVTT, preserving timing and text; anything
  that cannot survive conversion is named before you download.
- **C04 Time Shifter** — shift all cues by a signed offset (fixing constant
  sync drift), with dropped vs clamped-to-zero cues reported distinctly.
  It cannot fix drift that grows over time.
- **C09 Editor** — edit cue timing/text in a table (first 500 cues editable;
  the rest export unchanged), nudge/split cues, typography preview,
  export SRT or WebVTT.
- **C10 Subtitle Repair** — fixes safely correctable structure and shows
  every change first; the repair downloads as a new file.
- **C11 Merger** — combine files in your order with per-file offsets; the
  result is checked for overlaps.
- **C08 Text Extractor** — readable plain-text transcript from a subtitle
  file (from the captions you already have; not speech recognition).

## Document Lab (D01–D12)

PDF work happens locally with pdf-lib (inspect/merge/split/organise) and
pdf.js (render/preview). Library code loads from this site (vendored,
hash-pinned) only when a tool needs it — D09/D10/D11 and text-file reports
need no library at all — so a PDF tool needs to reach this site on first
use; if you are offline and the library is not in your browser cache yet
(the service worker caches it only after first use, so offline use before then is not guaranteed) it will
explain and stop. Your documents never leave the device.

**Honest PDF limits**

- **Encrypted/password-protected and signed PDFs are not supported** and are
  refused, never silently altered. Saving rewrites producer/modification
  metadata, which is why signed files are refused rather than stripped.
- No OCR, no redaction, no form-filling, no text editing inside a PDF.
  Metadata editing (D01) writes the PDF info dictionary only; XMP metadata
  is not rewritten, so some readers may still show old XMP values.
- Per-file limit 100 MB for most PDF tools (D06: 50 MB; D09: 5 MB; D11:
  200 MB), plus tool guards: merge input and split/export output capped at
  200 MB total, page organiser capped at 1000 pages, page-image export
  capped at 200 pages at a time.

**Workflows**

- **Inspect:** **D01 Metadata Inspector** (pages, page sizes, title/author/
  subject/keywords/creator/producer/dates as declared by the file — and
  edit title/author/subject/keywords into a downloaded copy), **D07 Page
  Preview** (render pages to check layout), **D12 Technical Report**
  (PDF or .txt/.md; JSON/Markdown download with SHA-256 and limitations).
- **Assemble:** **D02 Merge** (reorder/remove sources before merging,
  optional merged title), **D03 Split** (custom ranges, every-N-pages, or
  one PDF per page; ZIP of parts — store-only archive — with uncovered /
  duplicated pages called out in the plan preview), **D04 Page Extractor**
  (selected pages, order and repeats kept), **D05 Page Organizer**
  (reorder, remove, rotate per page or in bulk, reverse order).
- **Convert:** **D06 Image to PDF** (PNG/JPEG only, checked by content not
  filename — convert other formats in I02 first; page size, orientation,
  fit/fill, margins, background; EXIF orientation is not applied, so rotate
  sideways photos in I12 first), **D08 PDF Page to Image** (rendered pages
  as PNG/JPEG at a chosen scale).
- **Text and records:** **D09 Text Statistics** (paste or .txt/.md;
  characters/words/sentences/paragraphs, reading/speaking time at stated
  rates, Flesch readability *estimate* for English prose, most frequent
  words), **D10 Publishing Checklist** (configurable checks, TXT/Markdown/
  JSON export), **D11 Document Inventory** (any files: sizes, types,
  modified dates, SHA-256 hashes, exact-duplicate groups; JSON/CSV/
  Markdown export; nothing is deleted for you).

## Delivery Studio (E01–E12)

The last mile: names, hashes, inventories, registers and one tidy package.
Most tools accept any files; per-file limits are 200 MB unless stated
(E04/E05: 500 MB; E09 register import: 5 MB; E10: 10 MB). Hashes and
registers are **records, not proof** of ownership, licence validity or
authenticity — keep your original licence documents too.

**Package a client handover**

1. **E01 Batch Renamer** — prefix/suffix/find-replace/pattern with numbering,
   previewed before download; renamed files arrive as a ZIP (store-only
   archive, 200 MB total guard) because browsers cannot rename files in
   place on your disk. A rename-plan text file is also available.
2. **E02 Readable Filename Generator** — readable lowercase hyphenated names from
   typed titles or chosen files (accents folded to ASCII; names without an
   ASCII form become "file" — check those rows). No ranking promises.
3. **E03 Duplicate Detector** — exact duplicates by SHA-256 content hash.
   Similar-looking files with different bytes are not duplicates, and
   nothing is deleted for you.
4. **E04 SHA-256 Generator** — hashes with GNU `sha256sum`-format export
   (`SHA256SUMS.txt`, verifiable later with `sha256sum -c`), JSON and copy
   actions. **E05 Integrity Verifier** — compare a file against an expected
   hash (bare hash, `hash  filename` line, or a whole listing).
5. **E06 Inventory** (CSV/JSON/Markdown) and **E07 Project Manifest**
   (structured JSON of project metadata + assets) — the records a client or
   archive can check later. **E10 Version Comparison** diffs two manifests
   by filename + hash (added/removed/changed; a rename looks like a removal
   plus an addition; missing hashes are "unknown", never assumed same).
6. **E09 Copyright Source Register** — your own records of asset origin,
   licence and attribution (not proof of ownership), plus an
   embedded-provenance inventory, stored only in this browser; download JSON/CSV
   copies, import merges without overwriting. Clearing site data deletes
   the stored register.
7. **E11 Delivery Checklist** — customisable completion checklist (TXT/
   Markdown/JSON export), including loading workflow presets or your own
   custom presets (stored only in this browser; export JSON to keep them).
8. **E08 ZIP Package Creator** — one organised delivery ZIP under a folder
   name you choose, 200 MB total limit. Entries are **deflate-compressed
   when that measurably shrinks them** (already-compressed media is stored
   as-is; browsers without CompressionStream store everything) and the
   result states the real saving. Other Finalora ZIPs (I05, D03, E01,
   Passport) are store-only and say so.
9. **E12 Client Delivery Report** — printable HTML report (client, project,
   notes, file table with SHA-256) you can print to PDF.

## Publishing Passport workflow

The Passport is the project-level record that ties the studios together:
add your assets, run real checks, export the record. Open it from the dock
or `#/passport`; manage backups on the Projects page (`#/projects`).

1. **Create a project** and pick a workflow preset (YouTube preparation,
   podcast inspection, client handover, …) or a custom preset. Presets are
   guidance checklists, not platform rules.
2. **Add assets** (video, thumbnail, audio, captions, documents — up to
   500 MB per file). Files are inspected on this device; **asset files
   themselves are not stored in the project or included in exports** — only
   names, sizes, hashes and inspected facts. Keep your masters where they
   are and add them to the delivery yourself.
3. **Run checks.** Each check reports Passed / Warning / Failed / Not
   tested / Unsupported / Not applicable, based on the recorded asset
   facts. A check only passes after it actually ran. Changing the project
   (assets, checklist, sources, preset, name) **clears previous results**,
   so stale passes are never shown as current. Manifest/report checks pass
   only after a real export.
4. **Read the limitations in the export.** Passport loudness is BS.1770 integrated LUFS measured locally
   (not a certified broadcast meter; legacy RMS estimates stay labelled);
   peak is
   decoded sample peak, not true-peak; audio over 150 MB is not decoded in
   the Passport and subtitles over 10 MB are not parsed there — the tools
   in Audio Lab / Caption Studio handle those. The Passport never
   guarantees copyright compliance, monetisation, authenticity or platform
   acceptance.
5. **Export** the record as PDF report, JSON, inventory CSV, printable HTML
   report, or a ZIP package of records (store-only archive; records only —
   add your master files before delivery). Exports include warnings and the
   limitations section.
6. **Back up.** Projects live in this browser (IndexedDB, with a
   localStorage fallback). Export a backup JSON from the Projects page;
   clearing browsing/site data can delete projects. Imported projects are
   re-validated, never overwrite existing projects, and their check states
   are reset — imported records cannot pass until the files are re-inspected
   on your device.

## Three end-to-end workflows

**YouTube publish preparation**

1. V01 + V04 on the master; V09 if bitrate looks off for the resolution.
2. V06 for a 1280×720 thumbnail frame (or I06/I07 to check a designed
   thumbnail at feed sizes; I01 to get it under a size target).
3. A03/A04/A11 on the final audio mix if you export audio separately;
   remember A07 is peak-only normalization.
4. C01/C02 + C05/C06/C07 on the caption file; C04 if sync is constantly off.
5. E02 for a clean filename; E04 to record the master's hash.
6. Passport: add master, thumbnail and captions, run the YouTube preset
   checks, export the record. Upload the master yourself — Finalora does
   not publish anything.

**Podcast QC**

1. A01/A02 to confirm duration/channels and eyeball the waveform.
2. A05 for long silences; A08 to trim head/tail, A09 for fades.
3. A04 for clipping, A06 for mono compatibility, A11 for BS.1770 integrated
   loudness against your target (not a certified meter — see Audio Lab).
4. A10 if you need a WAV at a different rate/depth; remember there is no
   MP3/AAC encoder here, so final MP3 encoding happens in your usual tool.
5. C08/C12 if you ship a transcript or captions; E07/E04 for the episode
   manifest and hashes; Passport podcast preset for the record.

**Freelancer client handover**

1. E03 to catch exact duplicates; E01/E02 for final filenames.
2. I09 on images that should not carry EXIF/GPS; I08 to verify.
3. D10/E11 checklists completed honestly; E09 source register exported.
4. E06 inventory + E07 manifest + E04 `SHA256SUMS.txt`; E12 client report.
5. E08 to build the delivery ZIP (deflate where it helps, 200 MB total),
   then E05 to verify the package contents against the recorded hashes
   after transfer. Passport ZIP/JSON export as the QC record — remembering
   it contains records only, not the asset files.

## Privacy notes

- Processing is local: Canvas, Web Audio, Web Crypto and IndexedDB in your
  browser. Downloads are generated locally as blobs.
- There are no external fetches. pdf-lib/pdf.js library code is vendored
  in the repository and served from this site, loaded only when a
  Document Lab tool needs it. Document contents are not sent anywhere.
  If you are offline and the library file is not cached yet, those tools
  explain and stop.
- Projects, favorites, recent tools, settings, custom presets and the E09
  source register live in this browser's storage. Anyone with access to
  this browser profile can see them; clearing site data deletes them.
  Export backups (Projects page, E09, E11 presets) for anything you cannot
  afford to lose.
- Metadata tools cut both ways: I08 shows what an image declares, I09
  removes it by re-encoding. Hashes (E04) prove a file matches a recorded
  hash — not who made it or who owns it.

## Troubleshooting

- **"Could not decode" / unsupported codec** — your browser cannot decode
  that file. Try MP4 (H.264) or WebM for video; for audio, a WAV/MP3 your
  browser accepts. Finalora will not guess at unreadable files.
- **PDF tool stops offline** — it loads its library code from this site
  on first use; offline with nothing cached yet, that load fails.
  Reconnect and retry; your file was not uploaded. Encrypted or signed
  PDFs are refused by design.
- **V10 unavailable or slow** — segment export needs MediaRecorder +
  captureStream and re-records in real time (10-minute cap). Keep the tab
  in front while it records. Use a desktop editor for frame-accurate work.
- **File over the limit** — split the job (smaller batches for I05/D02/E08,
  page ranges for D03/D08) or reduce the file first (I03/I01, V11 maths).
  Limits are per file unless the tool states a total guard.
- **Projects missing** — they live in this browser's storage. Restore from
  a backup JSON on the Projects page. Imported check states reset by
  design; re-add files and re-run checks.
- **A check says Unsupported / Not tested** — that is the honest state, not
  a pass. The Passport and reports keep those states visible in exports.
