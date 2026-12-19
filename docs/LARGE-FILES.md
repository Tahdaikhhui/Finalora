# Large files — verified limits (Round 39)

Hope's direction (2026-12-19): gigabyte-scale handling and large
local selections. **Privacy unchanged:** 'uploadable' means selecting
or dropping large files on your own device; nothing is sent to a
server. Caps below are per file, from `js/lib/registry.js`
(`limitMB`, MiB). A cap was raised only where the processing path is
genuinely streaming and tested; decode-bound tools keep honest caps
with the reason stated. No multi-GB file has been tested in a real
browser yet — synthetic-metadata tests prove bounded reads and
correctness, not device behaviour (see Limitations).

## Streaming architecture

- **Hashing** (`js/lib/hash.js`): WebCrypto one-shot only ≤32 MiB;
  above that, incremental pure-JS SHA-256 over 1 MiB `File.slice`
  chunks (`Blob.stream()` deliveries sub-chunked to the same bound),
  monotonic real-byte progress, AbortSignal cancellation,
  changed-size detection. Memory is O(chunk) at any file size; the
  cost is time, which is why the streaming cap is 8 GiB, not
  unbounded.
- **ZIP** (`js/lib/zip.js`): entries CRC-scanned in slices and
  stored Blob-referenced; deflate only ≤256 MiB/entry (larger entries
  stored, heap O(chunk+entries)); cancel polled inside deflate.
  **No ZIP64**: honest ZIP32 limits (<4 GiB entry and archive,
  ≤65,535 entries), enforced before reading bytes.
- **Batch** (`js/lib/batch.js`): one-chunk-in-flight backpressure,
  progress, cooperative cancel; item caps hash 10,000 / captions
  1,000 (64M chars) / images 2,000 / ZIP 65,535 / audio 32 channels,
  256M worker samples; chunk 1 MiB, max message 16 MiB. No batch cap
  limits a single hash/ZIP file's bytes.
- **Passport** (Round 39 per-kind gating): `assetFileMB` 8192 is
  the hash/inventory admission cap (streaming SHA-256, bounded
  memory, byte progress + cancel). Deep inspection stays
  decode-bound per kind and is skipped with a stated note above
  its cap — audio decode 150 MiB, caption parse 10 MiB, PDF page
  count 100 MiB, video/image metadata decode 500 MiB — while the
  asset is still recorded with size + hash. Import stays 10 MiB.
  No decode-at-gigabyte-scale is claimed.
- **ZIP packaging (E01/E08, Round 39):** total guard 2 GiB
  (= registry `limitMB` 2048 per file, so one file may fill the
  package; selections over 2 GiB in total are refused from
  metadata before any byte is read). Both stream through the
  Blob-referenced builder (E01 renamed ZIP included — no
  whole-file reads; slice CRC, deflate only ≤256 MiB/entry,
  progress + cancel). The guard bounds the finished archive,
  which occupies its full size in browser storage and as the
  download; ZIP32 (<4 GiB entry/archive, ≤65,535 entries) is
  still enforced in `zip.js` before reading. The E08 plan
  builder receives the guard explicitly from `delivery.js` on
  every call.
- **Cancel/progress (Round 39):** E04–E07/E12/D11/E05 hashing
  and E01/E08 packaging wire an AbortSignal into the streaming
  hash/ZIP builder with real byte progress; Cancel is enabled
  only while work runs, disables itself when pressed, and a
  cancelled run produces no results/export (Passport asset
  hashing likewise, keeping only fully-inspected assets).
- **Limit display (Round 39):** `formatLimitMB` renders caps
  ≥1024 MiB as GiB (8192 → "8 GiB", 2048 → "2 GiB"); registry
  entries expose it as `limitLabel` and owned error/hint copy
  uses it. Shell surfaces outside this round's ownership
  (`js/ui.js` picker/validate copy, `js/app.js` formats line,
  `js/pages.js` studio line) still print raw `limitMB` + "MB"
  until the coordinator wires `limitLabel` there.

## Per-tool limits (all 75)

| Tool | Studio | Cap (MiB/file) | Class | Memory behaviour / reason |
|---|---|---:|---|---|
| V01 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| V02 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| V03 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| V04 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| V05 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| V06 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| V07 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| V08 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| V09 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| V10 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| V11 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| V12 | video | 500 | decode/whole-buffer | Browser media pipeline seek/decode; GB-scale unverified on real devices — not claimed |
| I01 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I02 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I03 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I04 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I05 | image | 25 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I06 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I07 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I08 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I09 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I10 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I11 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I12 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I13 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I14 | image | 25 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| I15 | image | 50 | decode/whole-buffer | Decoded bitmap + canvas memory (whole-image) |
| A01 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| A02 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| A03 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| A04 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| A05 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| A06 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| A07 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| A08 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| A09 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| A10 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| A11 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| A12 | audio | 100 | decode/whole-buffer | decodeAudioData whole-buffer + PCM memory |
| C01 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| C02 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| C03 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| C04 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| C05 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| C06 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| C07 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| C08 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| C09 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| C10 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| C11 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| C12 | caption | 5 | decode/whole-buffer | Whole-text parse in memory |
| D01 | document | 100 | decode/whole-buffer | pdf-lib/pdf.js whole-buffer document memory |
| D02 | document | 100 | decode/whole-buffer | pdf-lib/pdf.js whole-buffer document memory |
| D03 | document | 100 | decode/whole-buffer | pdf-lib/pdf.js whole-buffer document memory |
| D04 | document | 100 | decode/whole-buffer | pdf-lib/pdf.js whole-buffer document memory |
| D05 | document | 100 | decode/whole-buffer | pdf-lib/pdf.js whole-buffer document memory |
| D06 | document | 50 | decode/whole-buffer | pdf-lib/pdf.js whole-buffer document memory |
| D07 | document | 100 | decode/whole-buffer | pdf-lib/pdf.js whole-buffer document memory |
| D08 | document | 100 | decode/whole-buffer | pdf-lib/pdf.js whole-buffer document memory |
| D09 | document | 5 | decode/whole-buffer | Whole-text statistics in memory |
| D10 | document | 100 | decode/whole-buffer | pdf-lib/pdf.js whole-buffer document memory |
| D11 | document | 8192 | streaming | Streaming: 1 MiB slices, O(chunk+row) memory; time-bound (~32 MiB/s pure-JS SHA-256 measured in Node, slower on phones) |
| D12 | document | 100 | decode/whole-buffer | pdf-lib/pdf.js whole-buffer document memory |
| E01 | delivery | 2048 | streaming | Streaming ZIP builder (Blob-referenced, slice CRC, deflate ≤256 MiB/entry); 2 GiB total guard — archive occupies full size in browser storage/download |
| E02 | delivery | 8192 | streaming | Streaming: 1 MiB slices, O(chunk+row) memory; time-bound (~32 MiB/s pure-JS SHA-256 measured in Node, slower on phones) |
| E03 | delivery | 8192 | streaming | Streaming: 1 MiB slices, O(chunk+row) memory; time-bound (~32 MiB/s pure-JS SHA-256 measured in Node, slower on phones) |
| E04 | delivery | 8192 | streaming | Streaming: 1 MiB slices, O(chunk+row) memory; time-bound (~32 MiB/s pure-JS SHA-256 measured in Node, slower on phones) |
| E05 | delivery | 8192 | streaming | Streaming: 1 MiB slices, O(chunk+row) memory; time-bound (~32 MiB/s pure-JS SHA-256 measured in Node, slower on phones) |
| E06 | delivery | 8192 | streaming | Streaming: 1 MiB slices, O(chunk+row) memory; time-bound (~32 MiB/s pure-JS SHA-256 measured in Node, slower on phones) |
| E07 | delivery | 8192 | streaming | Streaming: 1 MiB slices, O(chunk+row) memory; time-bound (~32 MiB/s pure-JS SHA-256 measured in Node, slower on phones) |
| E08 | delivery | 2048 | streaming | Streaming ZIP builder (Blob-referenced, slice CRC, deflate ≤256 MiB/entry); 2 GiB total guard — archive occupies full size in browser storage/download |
| E09 | delivery | 5 | decode/whole-buffer | Whole JSON parse in memory |
| E10 | delivery | 10 | decode/whole-buffer | Whole JSON parse in memory |
| E11 | delivery | 1 | decode/whole-buffer | Whole JSON parse in memory |
| E12 | delivery | 8192 | streaming | Streaming: 1 MiB slices, O(chunk+row) memory; time-bound (~32 MiB/s pure-JS SHA-256 measured in Node, slower on phones) |

## Raised in Round 38

D11, E02, E03, E06, E07, E12: 200 → 8192 MiB. E04, E05: 500 → 8192
MiB. These tools hash/inventory/name files without decoding them;
memory stays one 1 MiB chunk plus one row per file.

## Raised in Round 39

E01, E08: 200 → 2048 MiB (per file and total package guard), on
the streaming ZIP builder with progress/cancel. Passport asset
admission: 500 → 8192 MiB on the streaming hash path only, with
per-kind decode caps unchanged (audio 150, caption 10, PDF 100,
video/image 500 MiB) and stated not-measured notes above them.

## Follow-ups (not yet done, not claimed)

- Real-browser multi-GB verification (below). Round 39 integration
  closed the remaining queue: analysis-plan default guard is 2 GiB
  and shell surfaces print GiB limit labels.

## Limitations

No real multi-GB file or browser test yet: slice/stream behaviour,
multi-GB archive download, and phone time/thermals are unverified.
ZIP64 is not implemented. Video/audio/image/PDF GB support is
explicitly **not** claimed.
