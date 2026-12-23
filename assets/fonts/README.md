# 字体说明

站点内的字体均为 SIL Open Font License 1.1（OFL）开源字体，可免费商用与自托管，版权归各字体作者所有。

| 字体 | 用途 | 来源 / 版权 |
| --- | --- | --- |
| **Ma Shan Zheng**（马善政毛笔楷书） | 名字、中文标题 | Google Fonts · <https://fonts.google.com/specimen/Ma+Shan+Zheng> · The Ma Shan Zheng Project Authors |
| **Great Vibes** | `Merry Christmas` 手写花体 | Google Fonts · <https://fonts.google.com/specimen/Great+Vibes> · TypeSETit, LLC |
| **Cinzel** | 英文小标（A LITTLE CHRISTMAS GIFT 等） | Google Fonts · <https://fonts.google.com/specimen/Cinzel> · Natanael Gama |

OFL 1.1 全文：<https://openfontlicense.org/open-font-license-official-text/>（也见 <https://scripts.sil.org/OFL>）。

本目录中的 `*.woff2` 为部署用子集/压缩产物；`src/fonts/` 中保留了原始 TTF 与子集化脚本（`tools/subset_fonts.py`）。
`mashanzheng.css` 按 unicode-range 分片加载中文字符，未用到的字由系统字体兜底。
