const sv=(path:string,viewBox='0 0 24 24',weight=1.5)=>`<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
export const icons:Record<string,string>={
  snow:sv('<path d="M12 2v20M3.4 7l17.2 10M3.4 17 20.6 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m10 14-1-4 4-1M4 14l4 1-1 4m10-14-1 4 4 1"/>'),
  sunset:sv('<path d="M2 16h20M5 20h14M6 15a6 6 0 0 1 12 0M12 2v3M3.4 6l2.1 2M20.5 6l-2 2M1 11l3 1m16 0 3-1"/>'),
  rain:sv('<path d="M5 14a4 4 0 0 1 .2-8 6 6 0 0 1 11.5.5 3.8 3.8 0 1 1 1 7.5h-9M7 17l-2 4m8-4-2 4m8-4-2 4"/>'),
  silence:sv('<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>'),
  sound:sv('<path d="M2 9h4l6-4v14l-6-4H2zM15.5 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>'),
  pin:sv('<path d="M19 10c0 5.2-7 11-7 11S5 15.2 5 10a7 7 0 0 1 14 0z"/><circle cx="12" cy="10" r="2.3"/>'),
  zoom:sv('<rect x="6.5" y="2" width="11" height="20" rx="5.5"/><path d="M12 5v5"/>'),
  drag:sv('<path d="M8 13V5a1.4 1.4 0 0 1 2.8 0v6-8a1.4 1.4 0 0 1 2.8 0v8-6a1.4 1.4 0 0 1 2.8 0v7-4a1.4 1.4 0 0 1 2.8 0v7c0 5-2.5 7-6.5 7-3.5 0-6-3-7.1-4.5l-3.1-5.1c-.7-1.6 1-2.5 2.3-1.5z"/>'),
  play:sv('<path d="m8 4 12 8-12 8z" fill="currentColor" stroke="none"/>'),
  pause:sv('<path d="M7 5h3v14H7zm7 0h3v14h-3z" fill="currentColor" stroke="none"/>'),
  hero:sv('<path d="m4 31 19 7 24-8-19-6zM5 31v3l18 7 23-8v-3M12 28l13 5 15-5M14 27v-6m5 8v-6m6 8v-6m5 4v-6m7 4v-6M5 18q7 2 17-5 10 4 22 2-4 5-19 9-13-3-20-6Zm6-6q8 0 13-7 7 6 15 4-3 5-15 8-8-1-13-5Zm13-10v4m-9 12v-3m18 2v-4"/><path d="m8 20 17 6 17-6m-26 8 9 3 11-4" opacity=".5"/>','0 0 50 44',1.05),
  detail:sv('<path d="M5 13q14 2 31-9l9 2q-14 12-29 14L5 16zm1 7 10 4 25-12M14 24v5l6 2v-8m8-3v5l6-2v-6M9 23l2 6 8 4 9-4 2-6m-6 8v10l-7-2v-7m-4-5 8 3 13-7"/><path d="m13 13 9 3m-4-5 8 3m-3-5 8 3m-3-5 8 3m-3-5 8 3" opacity=".65"/>','0 0 50 44',1.1),
  explode:sv('<path d="m5 12 18 7 22-8-19-6zm0 10 18 7 22-8-8-3M5 22l7-3m-7 13 18 7 22-8-8-3M5 32l7-3M23 5V1m0 19v4m0 6v5M6 15v3m37-5v4m-1 6v4" /><path d="m16 11 8 3 9-3-8-3z" opacity=".6"/>','0 0 50 44',1.1)
}
