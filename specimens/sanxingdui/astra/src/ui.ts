export const $ = <E extends HTMLElement = HTMLElement>(sel: string) =>
  document.querySelector<E>(sel)!;
export const $$ = <E extends HTMLElement = HTMLElement>(sel: string) => [
  ...document.querySelectorAll<E>(sel),
];
const icons: Record<string, string> = {
  sound: '<path d="M3 10v4m4-7v10m5-14v18m5-15v12m4-8v4"/>',
  full: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  light:
    '<path d="M12 2v3m7 0-2 2M3 12h3m12 0h3M4 5l2 2m2 7a5 5 0 1 1 8 0l-2 3h-4zM10 20h4"/>',
  spot: '<path d="m7 4 7-1 3 6-7 4zM12 13l4 6m-9-5-1 5m8-8 7 2M3 21h18"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3"/>',
  scan: '<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M2 12h20m-15 4 3-2m2-4 4-3"/>',
  cube: '<path d="M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
  focus:
    '<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/><circle cx="12" cy="12" r="3"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5"/>',
  ritual:
    '<circle cx="12" cy="12" r="3.4"/><path d="m12 1 1 5m6-3-2 4m6 1-5 2m5 5-5-1m2 6-4-3m-3 6-1-5m-7 3 3-4m-7-1 5-3M1 8l5 2m-3-7 5 4"/>',
  orbit:
    '<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-30 12 12)"/><circle cx="12" cy="12" r="2"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 5v5"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
};
export function initGraphics() {
  $$("i[data-i]").forEach(
    (i) =>
      (i.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        icons[i.dataset.i!] +
        "</svg>"),
  );
  let marks = "";
  for (let i = 0; i < 144; i++) {
    const a = (i * Math.PI) / 72,
      r = 221,
      r2 = r + (i % 12 === 0 ? 10 : i % 3 === 0 ? 5 : 2);
    marks +=
      '<path d="M' +
      (250 + Math.cos(a) * r) +
      " " +
      (250 + Math.sin(a) * r) +
      "L" +
      (250 + Math.cos(a) * r2) +
      " " +
      (250 + Math.sin(a) * r2) +
      '"/>';
  }
  $("#survey").innerHTML =
    '<svg viewBox="0 0 500 500" fill="none" stroke="#a69c70" stroke-width=".6"><g opacity=".65"><circle cx="250" cy="250" r="231"/><circle cx="250" cy="250" r="220"/><circle cx="250" cy="250" r="196" stroke-dasharray="1 9"/>' +
    marks +
    '</g><path d="M10 250h12m-6-6v12m465-6h10m-5-5v10M250 8v12m-6-6h12" opacity=".65"/></svg>';
}
export type Focus = "birds" | "gold" | "bronze" | "dragon" | "pit";
export function setupPanels(inspect: (focus: Focus) => void) {
  const panel = $("#sidepanel");
  function close() {
    panel.hidden = true;
    $$(".nav button").forEach((n) =>
      n.classList.toggle("current", n.dataset.panel === "exhibition"),
    );
  }
  $$(".nav button").forEach(
    (b) =>
      (b.onclick = () => {
        const p = b.dataset.panel;
        if (
          p === "exhibition" ||
          (!panel.hidden && b.classList.contains("current"))
        ) {
          close();
          return;
        }
        panel.hidden = false;
        $$(".nav button").forEach((n) =>
          n.classList.toggle("current", n === b),
        );
        $("#panel-type").textContent =
          p === "objects" ? "COLLECTION REGISTER" : "EXCAVATION RECORD";
        $("#panel-content").innerHTML =
          p === "objects"
            ? "<h2>Object index</h2>" +
              [
                [
                  "birds",
                  "01",
                  "Bronze Sacred Tree",
                  "一号青铜神树 · Nine sun-birds",
                ],
                ["gold", "02", "Gold Mask", "黄金面具 · Hammered foil"],
                [
                  "bronze",
                  "03",
                  "Protruding-Eye Mask",
                  "青铜纵目面具 · Projecting eyes",
                ],
                [
                  "dragon",
                  "04",
                  "Descending dragon",
                  "缘树神龙 · Trunk attachment",
                ],
                [
                  "pit",
                  "K2",
                  "Sacrificial deposit",
                  "二号祭祀坑 · Ivory, jade & bronze",
                ],
              ]
                .map(
                  ([f, n, t, s]) =>
                    '<button class="register-row" data-inspect="' +
                    f +
                    '"><b>' +
                    n +
                    "</b><span><strong>" +
                    t +
                    "</strong><small>" +
                    s +
                    "</small></span><em>↗</em></button>",
                )
                .join("")
            : '<h2>Field notes</h2><p>Guanghan, Sichuan Basin<br>Pit N° 2 · Excavated in 1986</p><h3>模型 · Scale study</h3><p>At 1:20, the 3.96 m tree measures 198 mm from its circular foot to the highest surviving branch.</p><h3>The ritual deposit</h3><p>Ivory, jade and fragmented bronzes lay together in the sacrificial pit. This interpretive section places the restored tree above a reconstruction of the deposit.</p><h3>地层 · Stratigraphy</h3><p>耕土层 — cultivated surface soil<br>灰褐淤泥层 — grey-brown alluvial silt<br>商代祭祀坑填土 — Shang-period pit fill</p><h3>分铸 · Piece-mold casting</h3><p>Explore the sockets, branch collars and separate ornaments in Assembly view. The gold reconstruction is a study of the metal’s appearance when newly cast.</p><small class="eyebrow gold">SECTION K2 &nbsp; / &nbsp; −4 M</small>';
        $$("[data-inspect]").forEach(
          (row) =>
            (row.onclick = () => {
              close();
              inspect(row.dataset.inspect as Focus);
            }),
        );
      }),
  );
  $("#close-panel").onclick = close;
  return close;
}
