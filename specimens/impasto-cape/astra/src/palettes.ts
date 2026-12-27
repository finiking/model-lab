export const pigmentNames = [
  'sky',
  'haze',
  'horizon',
  'cloud',
  'cloudLight',
  'sun',
  'seaDeep',
  'sea',
  'seaLight',
  'foam',
  'glint',
  'cliffDark',
  'cliff',
  'cliffLight',
  'turf',
  'grass',
  'stalk',
  'wheat',
  'wheatLight',
  'path',
  'pathLight',
  'pineDark',
  'pine',
  'pineLight',
  'bark',
  'plaster',
  'red',
  'slate',
  'brass',
  'flower',
  'cloth',
  'night',
  'far',
  'farLight',
  'snow',
] as const;
export type Ink = typeof pigmentNames[number];
export const ink = Object.fromEntries(pigmentNames.map((n, i) => [n, i])) as Record<Ink, number>;
export const palettes = [
  {
    name: 'Starry Cobalt Nocturne',
    short: 'Nocturne',
    time: 'Nightfall',
    colors:
      `243566 425d95 9aafb3 52649a 86a6c4 ffe4a0 172d53 265579 46869c a0cbce d5c899 242b43 41465d 686681 52574f 5b6952 93916b b8a365 e0cc91 74716c a6a08b 192e38 294444 41625e 443f48 b4b3ab 9c514c 2d3549 e9b86e b17f93 ad584c 242e45 48587b 73869c d5d6de`,
  },
  {
    name: 'Monet Sunrise Cliff',
    short: 'Sunrise',
    time: 'First light',
    colors:
      `718fac eaa396 ffdb9f aa91a2 fcd7a9 fff0bc 244c65 387f89 76ada7 d6ddc6 f4cc9d 494351 806b70 bb967d 767e51 899051 a09c58 ccac55 e9cd83 b69975 d1b58f 1b3336 304d42 62724e 624e46 f2dcc0 b5503d 344b58 e8bc61 d74933 bd4936 293841 828799 b1a0a4 f3dfbe`,
  },
  {
    name: 'Crimson Tempest',
    short: 'Tempest',
    time: 'Storm light',
    colors:
      `51465e bd6b70 eea17d 8c596c d88d85 ffd89d 243746 3b5d69 628387 b6bdb3 dfaa91 332f41 685161 a17a72 6e6b48 7a7951 a4925d b99a5c dbb47b a38a77 cfab8c 273638 3e4944 697052 514345 cdb69f 9e493c 3d4657 db9d63 c95141 a64736 2f303d 795e71 a57e87 dbbdb5`,
  },
  {
    name: 'Alpine Snow Impasto',
    short: 'Alpine',
    time: 'Winter light',
    colors:
      `7f9db8 b7c5cf f4d9c1 a1b0c2 dee0df fff0cb 3a5a70 527e90 8eaeb9 dbdfdb f2ddc6 4d5265 777d8e b3b4c0 bec3be d2d3c4 ada988 d1c8a2 e8dfc8 b1afb0 ded9ce 314651 435e61 809393 6b6667 e7ded0 a95b4b 4c5c6e d8ad6f c88883 b45442 394453 929dad b4bfcc f5f2e8`,
  },
].map((p) => ({ ...p, colors: p.colors.split(' ').map((c) => '#' + c) }));
