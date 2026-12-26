# Fonts

`app/layout.tsx` loads these files with `next/font/local`, so neither the build nor
the browser contacts a font service.

All three come from the [Google Fonts repository](https://github.com/google/fonts) at commit
`d50d12f162efc7bde4ce60f64b03949c56c9f317` and are licensed under the SIL Open Font License 1.1,
which allows bundling, modifying and redistributing them. None declares a Reserved Font Name.

| File | Version | Source in that repository | Weights | License |
| --- | --- | --- | --- | --- |
| `NotoSansKhmer.woff2` | 2.004 | `ofl/notosanskhmer/NotoSansKhmer[wdth,wght].ttf` | 400–700 | `NotoSansKhmer-OFL.txt` |
| `Outfit.woff2` | 1.100 | `ofl/outfit/Outfit[wght].ttf` | 300–900 | `Outfit-OFL.txt` |
| `JetBrainsMono.woff2` | 2.211 | `ofl/jetbrainsmono/JetBrainsMono[wght].ttf` | 400–700 | `JetBrainsMono-OFL.txt` |

## How the files were made

They are variable fonts, cut down to the weights and characters the app loaded from Google
Fonts before: its "latin" set for all three, plus its "khmer" set for Noto Sans Khmer. Khmer
keeps every upstream layout feature (`--layout-features='*'`) because subscripts and vowel
signs depend on them. A character outside these sets falls back to a system font.

To rebuild, download the three source files and run this with fonttools 4.69.1 and brotli 1.2.1:

```bash
LATIN="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"
KHMER="U+1780-17FF,U+19E0-19FF,U+200C-200D,U+25CC"

fonttools varLib.instancer "NotoSansKhmer[wdth,wght].ttf" wdth=100 wght=400:700 -o khmer.ttf
# Default weight 400, not upstream's 100: Next.js sizes the fallback font from the default.
fonttools varLib.instancer "Outfit[wght].ttf" wght=300:400:900 -o outfit.ttf
fonttools varLib.instancer "JetBrainsMono[wght].ttf" wght=400:700 -o mono.ttf

pyftsubset khmer.ttf --unicodes="$KHMER,$LATIN" --layout-features='*' --name-IDs='*' --flavor=woff2 --output-file=NotoSansKhmer.woff2
pyftsubset outfit.ttf --unicodes="$LATIN" --layout-features+=pnum,tnum --name-IDs='*' --flavor=woff2 --output-file=Outfit.woff2
pyftsubset mono.ttf --unicodes="$LATIN" --name-IDs='*' --flavor=woff2 --output-file=JetBrainsMono.woff2
```
