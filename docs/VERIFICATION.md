# Tool verification matrix (75 tools)

Status key: Implemented = real local processing code paths with validation/errors/downloads. Browser-operation evidence is **UNVERIFIED** until live/manual testing with synthetic files; pure-logic coverage is in `tests/`.

| ID | Tool | Status | Formats | Limit | Test evidence | Limitations |
|---|---|---|---|---|---|---|
| V01 | Video Metadata Inspector | Implemented | MP4, WebM, MOV (browser-dependent) | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V02 | Video Resolution Analyzer | Implemented | MP4, WebM, MOV | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V03 | Aspect Ratio Checker | Implemented | MP4, WebM, MOV | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V04 | Publishing Specification Checker | Implemented | MP4, WebM, MOV | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V05 | Video Frame Extractor | Implemented | MP4, WebM, MOV | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V06 | Video Thumbnail Generator | Implemented | MP4, WebM, MOV | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V07 | Video Contact Sheet Generator | Implemented | MP4, WebM, MOV | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V08 | Video Safe Zone Visualizer | Implemented | MP4, WebM, MOV | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V09 | Video Bitrate Estimator | Implemented | MP4, WebM, MOV | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V10 | Video Segment Exporter | Implemented | MP4, WebM, MOV | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V11 | Video Size Estimator | Implemented | No file needed (optional video) | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V12 | Video Technical Report | Implemented | MP4, WebM, MOV | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| I01 | Image Compressor | Implemented | PNG, JPEG, WebP, GIF, BMP, AVIF* | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I02 | Image Format Converter | Implemented | PNG, JPEG, WebP, GIF, BMP, AVIF* | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I03 | Image Resizer | Implemented | PNG, JPEG, WebP, GIF, BMP, AVIF* | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I04 | Precision Image Cropper | Implemented | PNG, JPEG, WebP, GIF, BMP, AVIF* | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I05 | Batch Image Processor | Implemented | PNG, JPEG, WebP, GIF, BMP | 25 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I06 | Thumbnail Preview Simulator | Implemented | PNG, JPEG, WebP | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I07 | Thumbnail Technical Analyzer | Implemented | PNG, JPEG, WebP | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I08 | Image Metadata Inspector | Implemented | PNG, JPEG, WebP | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I09 | Image Metadata Remover | Implemented | PNG, JPEG, WebP | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I10 | Image Color Palette Extractor | Implemented | PNG, JPEG, WebP | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I11 | Image Comparison Studio | Implemented | PNG, JPEG, WebP | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I12 | Image Rotation and Flip | Implemented | PNG, JPEG, WebP | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I13 | Watermark Studio | Implemented | PNG, JPEG, WebP | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I14 | Image Contact Sheet | Implemented | PNG, JPEG, WebP | 25 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I15 | Image File Size Estimator | Implemented | PNG, JPEG, WebP | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| A01 | Audio Metadata Inspector | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| A02 | Audio Waveform Visualizer | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| A03 | Audio Peak Analyzer | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| A04 | Audio Clipping Detector | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| A05 | Silence Detector | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| A06 | Audio Channel Analyzer | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| A07 | Audio Normalization | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| A08 | Audio Trimmer | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| A09 | Audio Fade Studio | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| A10 | Audio Format Converter | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| A11 | Loudness Analyzer | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| A12 | Audio Quality Report | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Codec tags not exposed; LUFS is estimate |
| C01 | SRT Validator | Implemented | .srt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| C02 | WebVTT Validator | Implemented | .vtt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| C03 | Subtitle Format Converter | Implemented | .srt, .vtt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| C04 | Subtitle Time Shifter | Implemented | .srt, .vtt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| C05 | Subtitle Reading-Speed Analyzer | Implemented | .srt, .vtt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| C06 | Subtitle Line-Length Checker | Implemented | .srt, .vtt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| C07 | Subtitle Overlap Detector | Implemented | .srt, .vtt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| C08 | Subtitle Text Extractor | Implemented | .srt, .vtt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| C09 | Subtitle Editor | Implemented | .srt, .vtt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| C10 | Subtitle Repair Assistant | Implemented | .srt, .vtt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| C11 | Subtitle Merger | Implemented | .srt, .vtt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| C12 | Subtitle Quality Report | Implemented | .srt, .vtt | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Structure/timing only; meaning never rewritten |
| D01 | PDF Metadata Inspector | Implemented | .pdf | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| D02 | PDF Merge | Implemented | .pdf | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| D03 | PDF Split | Implemented | .pdf | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| D04 | PDF Page Extractor | Implemented | .pdf | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| D05 | PDF Page Organizer | Implemented | .pdf | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| D06 | Image to PDF | Implemented | PNG, JPEG | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| D07 | PDF Page Preview | Implemented | .pdf | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| D08 | PDF Page to Image | Implemented | .pdf | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| D09 | Text Statistics Analyzer | Implemented | .txt, .md or paste | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| D10 | Document Publishing Checklist | Implemented | Any files | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| D11 | Document Inventory | Implemented | Any files | 200 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| D12 | Document Technical Report | Implemented | .pdf, .txt | 100 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Needs cdnjs library code; encrypted/signed PDF unsupported |
| E01 | Batch File Renamer | Implemented | Any files | 200 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E02 | SEO-Friendly Filename Generator | Implemented | Any files or text | 200 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E03 | Duplicate File Detector | Implemented | Any files | 200 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E04 | SHA-256 File Hash Generator | Implemented | Any files | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E05 | File Integrity Verifier | Implemented | Any file | 500 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E06 | File Inventory Generator | Implemented | Any files | 200 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E07 | Project Manifest Generator | Implemented | Any files | 200 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E08 | ZIP Package Creator | Implemented | Any files | 200 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E09 | Copyright Source Register | Implemented | Form + optional files | 50 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E10 | Version Comparison | Implemented | .json manifests | 10 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E11 | Professional Delivery Checklist | Implemented | Form | 5 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E12 | Client Delivery Report | Implemented | Any files + form | 200 MB | Registry + pure-logic tests where applicable; browser op UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |

Malformed/empty/oversized handling: shared validators reject empty and over-limit files with explanations; decoders surface browser errors; caption/PDF parsers report structural problems. Each remains to be exercised in a real browser matrix before release claims.
