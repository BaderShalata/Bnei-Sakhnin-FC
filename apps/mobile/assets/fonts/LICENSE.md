# Bundled fonts

All three families are licensed under the **SIL Open Font License 1.1**, which permits
bundling and redistribution inside an application. Full licence text:
<https://openfontlicense.org/>

| Family    | Script          | Copyright                                  | Source                                        |
| --------- | --------------- | ------------------------------------------ | --------------------------------------------- |
| Tajawal   | Arabic          | Copyright © 2016 Boutros International     | <https://fonts.google.com/specimen/Tajawal>   |
| Assistant | Hebrew          | Copyright © 2015 Ben Nathan                | <https://fonts.google.com/specimen/Assistant> |
| Inter     | Latin, numerals | Copyright © 2016 The Inter Project Authors | <https://fonts.google.com/specimen/Inter>     |

## Why these are bundled rather than fetched at runtime

A supporter opening the app at a stadium may have no usable connection. Fonts fetched on
first launch would leave them looking at fallback glyphs — or, worse, at a layout that
reflows once the real font arrives. Bundling costs about 2 MB and removes the failure mode.

## Weights

`Tajawal` has no 600 weight upstream. Where the type scale asks for 600 in Arabic, Flutter
selects the nearest **real** weight rather than synthesising one. This is deliberate:
synthetic bold is particularly damaging to Arabic letterforms (DESIGN_SYSTEM.md §3.3), so
no faux weight is ever declared.
