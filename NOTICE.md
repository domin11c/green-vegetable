# Green Vegetable attribution

The following notices refer to the [Thailand Canonical Administrative Names source project](https://github.com/DevelopedbyWill/thailand-canonical-admin-names) and its upstream data. Green Vegetable adapts administrative names and coordinates for geographic indexing under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The upstream software licence does not apply to the entire application.

Soil estimates use [FAO and IIASA HWSD v2.0](https://www.fao.org/family-farming/detail/en/c/1635950/). Crop images are credited to [PNGimg](https://pngimg.com/license) under CC BY-NC 4.0. The Gemma model is downloaded separately and subject to the [Gemma Terms of Use](https://ai.google.dev/gemma/terms). The Pages build includes dependency notices in THIRD-PARTY.txt.

The Thailand Canonical Administrative-Names Reference composes data from four MIT-licensed upstream repositories. Each is acknowledged here per MIT's notice-preservation requirement and per CC BY 4.0's attribution requirement on derivative works.

## thailand-geography-data/thailand-geography-json

- **Repository:** https://github.com/thailand-geography-data/thailand-geography-json
- **Copyright:** (c) 2023-Present Joe Takara
- **License:** MIT
- **Used for:** Primary ADM1 names base (TIS-1099 codes, English names, Thai-script names)

## kongvut/thai-province-data

- **Repository:** https://github.com/kongvut/thai-province-data
- **Copyright:** (c) Kongvut Sangkla
- **License:** MIT
- **Used for:** Region grouping (`geography_id`), subdistrict lat/long for centroid fallback, English-spelling cross-validation

## GeoThai/data

- **Repository:** https://github.com/GeoThai/data
- **License:** MIT
- **Used for:** English-spelling cross-validation (v1 and v2)

## piyayut-ch/mapthai

- **Repository:** https://github.com/piyayut-ch/mapthai
- **Copyright:** (c) Piyayut Chitchumnong (ORCID linked in package DESCRIPTION)
- **License:** MIT
- **Used for:** ADM1 polygon source for centroid computation. Polygons themselves are not redistributed in this artifact; only the computed centroid lat/long per province.

## Source licence texts

See the [upstream repository](https://github.com/DevelopedbyWill/thailand-canonical-admin-names) for the original licence files and attribution notices.

ขอบเขตประเทศไทยจาก [Natural Earth Admin 0 Countries 1:10m](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/) Public Domain คัดเฉพาะฟีเจอร์ THA เพื่อแสดงภาพรวม
