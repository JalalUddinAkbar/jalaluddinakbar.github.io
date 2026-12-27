# Academic site of Jalal Uddin Md Akbar

Plain HTML, CSS and one script. No build step and no libraries.

- `index.html`: all content, plus the light/dark switch (dark is the default). To add a paper, copy an `<li>` in the publications list.
- `assets/style.css`: colours and type are set at the top.
- `assets/viewer.js`: the 3D chest viewer. Colours and layers are in the list at the top.
- `assets/chest.bin`: the 3D points, made from the 3D Slicer CTChest sample (see `assets/CT-DATA-LICENSE.txt`, which must stay with the site). The PET layer is simulated.
- `assets/page.js`: journey animation, filters, tools and contact form.
- `assets/chest-detail.bin`: extra vessel points, loaded when the visitor starts to scroll.
- `assets/fields.js`: the three moving pictures in Research. Data: `xray-turn.webp`, `scan-plain.webp` and `vessels-found.webp` are made from the same CT sample; `heart-activity.png` is simulated. The `field-*.jpg` files are the still versions.
- `doc/CV_Jalal.pdf`: replace this file to update the CV.

To preview, run `python3 -m http.server` here and open http://localhost:8000.

Fonts: Gloock for headings and Figtree for text, both under the SIL Open Font License.
Map outline: Natural Earth (public domain).

## Visitor map

The map in Contact is the MapMyVisitors image for this site (same id as the old site, so the count continues). It counts a visit each time it loads. Full numbers: https://mapmyvisitors.com/web/1bzg5
Colors and glow are the `#land` and `#lights` filters in `index.html`.
