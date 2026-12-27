const paths: Record<string, string> = {
  sound: '<path d="M3 10h4l5-4v12l-5-4H3z M15 9q4 3 0 6m3-9q6 6 0 12"/>',
  moon: '<path d="M19.5 15.4A8.5 8.5 0 0 1 8.6 4.5a8.5 8.5 0 1 0 10.9 10.9Z"/><path d="M16 4v4m-2-2h4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
  snow: '<path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3m-6 16 3-3 3 3M4 10l4-1-1-4m13 9-4 1 1 4M7 19l1-4-4-1m13-9-1 4 4 1"/>',
  orbit:
    '<circle cx="12" cy="12" r="7"/><ellipse cx="12" cy="12" rx="10" ry="3.4" transform="rotate(-35 12 12)"/><path d="m7 2 10 20"/>',
  flow: '<path d="M2 7q3-3 6 0t6 0t6 0M2 12q3-3 6 0t6 0t6 0M2 17q3-3 6 0t6 0t6 0"/>',
  miniLantern: '<path d="M6 5q6-4 12 0l-1.5 10-3 3h-3l-3-3zM8 15h8m-5 5h2"/>',
  drag: '<path d="M9 12V5q1-3 3 0v6-2q1-3 3 0v2-1q2-2 3 1v1q2-2 3 1v3q0 5-5 6h-3q-3 0-5-3l-4-6q0-2 2-1l3 2"/>',
  scroll: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/>',
  tower:
    '<path d="M24 3v4m-2-2h4M7 17q9 0 17-10 8 10 17 10l-5 3H12zM13 20v6m5-6v6m12-6v6m5-6v6M5 29q11 0 14-5h10q4 5 14 5l-5 3H10zM12 32v8m6-8v7m12-7v7m6-7v8M7 40h34M4 43h40M21 39v-5h6v5"/>',
  boat: '<path d="M3 29q6 4 12 3h18q7 0 12-6-2 11-15 12H15Q7 37 3 29zM8 19q7 0 10-6h12q4 6 10 6l-3 3H11zM13 22v9m6-9v10m10-10v10m6-10v9M17 13h14M4 42q4-3 9 0t10 0 10 0 10 0M23 11V7"/>',
  stack:
    '<path d="m3 14 21-10 21 10-21 10zM3 23l7-3m28 0 7 3-21 11L3 23m0 10 7-4m28 0 7 4-21 11L3 33M24 15V9m-3 3 3-3 3 3"/>',
  release:
    '<path d="M12 10Q23 4 35 10l-2 16-6 9h-7l-6-9zM12 10q11 5 23 0M15 26q8 4 18 0m-13 9h7m-9-22 4 19m8-19-4 19m-5 7-2 5m6-5v4m4-5 2 3M5 12v5m-2-2h5m31 4v6m-3-3h6"/>',
}
export function icons() {
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
    const name = el.dataset.icon!,
      large = el.classList.contains('dockIcon')
    el.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 ' +
      (large ? '48 48' : '24 24') +
      '">' +
      paths[name] +
      '</svg>'
  })
}
