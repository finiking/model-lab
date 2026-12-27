const paths: Record<string, string> = {
  brand:
    '<path d="M1 24 7 17h3l5-9 4 7 3-3 11 12H1Z"/><path d="m5 24 8-6 3 2 4-3 10 7M9 24l6-3 4 2 4-2"/><circle cx="25.5" cy="7" r="2.2"/>',
  sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
  moon: '<path d="M19.7 15.2A8.2 8.2 0 0 1 9 4a8 8 0 1 0 10.7 11.2Z"/><path d="m17.5 3 .6 1.8 1.9.6-1.9.6-.6 1.9-.6-1.9-1.9-.6 1.9-.6z"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9.6 4.4l2.4 2.2 2.4-2.2M9.6 19.6l2.4-2.2 2.4 2.2M4.4 10l3-.8-.6-3.1M17 18l-.5-3.2 3.1-.8M4.5 14l3.1.8-.6 3.1M17 6l-.5 3.2 3.1.8"/>',
  audio: '<path d="M3 10v4m3-7v10m4-14v18m4-15v12m4-9v6m3-5v4"/>',
  pin: '<path d="M18.5 9.1C18.5 14 12 21 12 21S5.5 14 5.5 9.1a6.5 6.5 0 1 1 13 0Z"/><circle cx="12" cy="9" r="2"/>',
  orbit:
    '<ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-26 12 12)"/><circle cx="12" cy="12" r="2.4"/>',
  hero: '<path d="M2 19h20M3 17v-5h3V9h4V6h6v4h3v3h2v4H3Zm7-11V4h6v2M6 12h3m3-3h2m-2 3h2m3 1h2M5 15h2m3 0h4"/>',
  detail:
    '<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M7 15l5-7 5 7H7Zm5-7V6m-1 12h2"/>',
  layers: '<path d="m2 8 10-5 10 5-10 5-10-5Zm0 5 10 5 10-5M2 17l10 5 10-5"/>',
  sweep:
    '<path d="M2 17h20M5 20h14M6.5 16a5.5 5.5 0 0 1 11 0M12 3v4m-8 1 2 2m12 0 2-2M2 13l2 .6m18-.6-2 .6"/>',
};
export function icons() {
  for (const el of document.querySelectorAll<HTMLElement>("[data-icon]")) {
    const n = el.dataset.icon!,
      brand = n === "brand";
    el.innerHTML =
      '<svg aria-hidden="true" width="' +
      (brand ? 34 : 24) +
      '" height="' +
      (brand ? 29 : 24) +
      '" viewBox="' +
      (brand ? "0 0 35 29" : "0 0 24 24") +
      '" fill="none" stroke="currentColor" stroke-width="' +
      (brand ? 1.35 : 1.5) +
      '" stroke-linejoin="round" stroke-linecap="round">' +
      paths[n] +
      "</svg>";
  }
}
