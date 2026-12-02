/**
 * True 6-Face CSS 3D Arknights Pass Collector Blind Box Renderer.
 * Every box is a genuine 3D rectangular prism (transform-style: preserve-3d) with:
 *  - Real 3D Front Face (matte-metallic Arknights Pass cover + window emblem + specs)
 *  - Real 3D Left Spine (vertical "ARKNIGHTS // PASS" industrial spine)
 *  - Real 3D Right Side (serial barcode & accent bar)
 *  - Real 3D Back & Bottom faces
 *  - Separate Hinged 3D Top Lid (roof + front lip + side flaps) that physically swings open!
 *  - Glowing Interior Light Cavity that blazes as the 3D lid lifts!
 */

const BOX_SPECS = {
  standard: {
    body: ['#1c2738', '#111824', '#0a0f18'],
    spine: '#0d1420',
    lidTop: '#243247',
    accent: '#22d3ee',
    sec: '#f59e0b',
    code: 'RI-01',
    en: 'RHODES ISLAND PASS',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="54" fill="url(#wGlow_standard)" opacity="0.58"/>
      <circle cx="115" cy="116" r="46" fill="none" stroke="#22d3ee" stroke-opacity="0.34" stroke-width="1.2" stroke-dasharray="4 3"/>
      <polygon points="115,62 169,116 115,170 61,116" fill="rgba(10,18,32,0.7)" stroke="#22d3ee" stroke-width="2.2"/>
      <polygon points="115,74 157,116 115,158 73,116" fill="none" stroke="#f59e0b" stroke-width="1.3" opacity="0.82"/>
      <polygon points="115,80 139,116 115,152 91,116" fill="#0f172a" stroke="#67e8f9" stroke-width="1.6"/>
      <polygon points="115,80 139,116 115,122" fill="rgba(255,255,255,0.36)"/>
      <polygon points="115,80 91,116 115,122" fill="rgba(34,211,238,0.28)"/>
      <polygon points="115,152 139,116 115,122" fill="rgba(0,0,0,0.5)"/>
      <polygon points="115,100 125,116 115,132 105,116" fill="#f59e0b"/>
      <polygon points="115,106 120,116 115,126 110,116" fill="#fef08a"/>
    `,
  },
  senior: {
    body: ['#162c54', '#131d40', '#0c1126'],
    spine: '#0b142d',
    lidTop: '#1f3b6e',
    accent: '#38bdf8',
    sec: '#a78bfa',
    code: 'SR-02',
    en: 'SENIOR OPERATOR PASS',
    tiers: ['R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_senior)" opacity="0.68"/>
      <polygon points="115,64 161,90 161,142 115,168 69,142 69,90" fill="rgba(12,20,48,0.75)" stroke="#7dd3fc" stroke-width="2.4"/>
      <path d="M84 108 L115 84 L146 108 L136 119 L115 102 L94 119 Z" fill="#e0f2fe"/>
      <path d="M84 128 L115 104 L146 128 L136 139 L115 122 L94 139 Z" fill="#c4b5fd"/>
      <polygon points="115,135 123,147 115,156 107,147" fill="#38bdf8"/>
    `,
  },
  gold: {
    body: ['#261d12', '#17110a', '#0c0804'],
    spine: '#3d2708',
    lidTop: '#4a310a',
    accent: '#fbbf24',
    sec: '#f97316',
    code: 'TOP-6★',
    en: 'TOP OPERATOR // 高资',
    tiers: ['SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="62" fill="url(#wGlow_gold)" opacity="0.78"/>
      <path d="M52 116 L86 96 L86 136 Z M178 116 L144 96 L144 136 Z" fill="#f59e0b" opacity="0.42"/>
      <polygon points="115,60 165,88 165,144 115,172 65,144 65,88" fill="rgba(20,12,4,0.85)" stroke="#fde047" stroke-width="2.6"/>
      <polygon points="115,70 156,93 156,139 115,162 74,139 74,93" fill="none" stroke="#f97316" stroke-width="1.2" stroke-dasharray="5 3"/>
      <polygon points="115,76 124,98 147,98 129,111 136,133 115,120 94,133 101,111 83,98 106,98" fill="#fde047" stroke="#ffffff" stroke-width="1.2"/>
      <rect x="70" y="135" width="90" height="22" rx="4" fill="#f59e0b" stroke="#fef9c3" stroke-width="1.2"/>
      <text x="115" y="150" text-anchor="middle" fill="#1a0d02" font-size="11.5" font-weight="900" letter-spacing="1.2" font-family="sans-serif">高级资深干员</text>
    `,
  },
  legend: {
    body: ['#541335', '#281448', '#101e3f'],
    spine: '#200d30',
    lidTop: '#661a44',
    accent: '#fb7185',
    sec: '#fbbf24',
    code: 'LEG-04',
    en: 'TERRA CHRONICLE PASS',
    tiers: ['R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="58" fill="url(#wGlow_legend)" opacity="0.75"/>
      <polygon points="115,62 169,116 115,170 61,116" fill="rgba(18,12,34,0.68)" stroke="#fbbf24" stroke-width="2.4"/>
      <path d="M84 135 L94 92 L115 110 L136 92 L146 135 Z" fill="#fde047" stroke="#ffffff" stroke-width="1.5"/>
      <rect x="84" y="138" width="62" height="7" rx="2" fill="#fb7185"/>
      <circle cx="94" cy="86" r="4" fill="#fff"/><circle cx="115" cy="77" r="5" fill="#fef08a"/><circle cx="136" cy="86" r="4" fill="#fff"/>
    `,
  },
  yan: {
    body: ['#66161e', '#360c12', '#1a060a'],
    spine: '#29090f',
    lidTop: '#7a1c25',
    accent: '#fde68a',
    sec: '#ef4444',
    code: 'YAN-05',
    en: 'YAN & LUNGMEN PASS',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="142" cy="92" r="28" fill="#fde047" opacity="0.92"/>
      <circle cx="142" cy="92" r="38" fill="#f59e0b" opacity="0.22"/>
      <path d="M76 114 L115 84 L154 114 Z" fill="#ef4444" stroke="#fde047" stroke-width="1.6"/>
      <path d="M66 134 L115 102 L164 134 Z" fill="#b91c1c" stroke="#fde047" stroke-width="1.6"/>
      <rect x="90" y="134" width="50" height="30" fill="#7f1d1d" stroke="#fde047" stroke-width="1.6"/>
      <rect x="106" y="144" width="18" height="20" fill="#fde047"/>
      <path d="M54 146 Q78 134 100 146" fill="none" stroke="#fef3c7" stroke-width="2" opacity="0.75"/>
    `,
  },
  kazdel: {
    body: ['#4d0d25', '#24081a', '#10040e'],
    spine: '#1c0614',
    lidTop: '#5e112e',
    accent: '#fb7185',
    sec: '#c084fc',
    code: 'KZD-06',
    en: 'KAZDEL & BABEL PASS',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="108" r="36" fill="#e11d48" opacity="0.9"/>
      <path d="M105 72 L119 104 L103 122 L117 146" fill="none" stroke="#180510" stroke-width="5"/>
      <path d="M62 124 Q58 72 95 78 Q80 96 87 130 Z" fill="#14040e" stroke="#fda4af" stroke-width="1.8"/>
      <path d="M168 124 Q172 72 135 78 Q150 96 143 130 Z" fill="#14040e" stroke="#fda4af" stroke-width="1.8"/>
      <polygon points="115,120 133,168 97,168" fill="#4c1d95" stroke="#c084fc" stroke-width="1.8"/>
    `,
  },
  kazimierz: {
    body: ['#223d1b', '#142414', '#26200b'],
    spine: '#111f12',
    lidTop: '#2c4d23',
    accent: '#facc15',
    sec: '#10b981',
    code: 'KZM-07',
    en: 'KAZIMIERZ KNIGHT PASS',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="52" fill="url(#wGlow_kazimierz)" opacity="0.62"/>
      <path d="M115 66 L157 84 L149 138 L115 166 L81 138 L73 84 Z" fill="rgba(14,40,24,0.82)" stroke="#fde047" stroke-width="2.6"/>
      <line x1="115" y1="74" x2="115" y2="156" stroke="#fde047" stroke-width="4"/>
      <line x1="81" y1="110" x2="149" y2="110" stroke="#fde047" stroke-width="4"/>
      <polygon points="115,92 129,110 115,128 101,110" fill="#10b981" stroke="#fef9c3" stroke-width="2"/>
    `,
  },
  aegir: {
    body: ['#0a3f5c', '#062238', '#041221'],
    spine: '#051a2c',
    lidTop: '#0d4f73',
    accent: '#22d3ee',
    sec: '#38bdf8',
    code: 'AEG-08',
    en: 'AEGIR & IBERIA PASS',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="52" fill="url(#wGlow_aegir)" opacity="0.68"/>
      <circle cx="115" cy="116" r="44" fill="none" stroke="#67e8f9" stroke-opacity="0.42" stroke-width="1.4" stroke-dasharray="5 3"/>
      <path d="M115 70 L115 160 M87 88 L87 116 Q87 132 115 132 Q143 132 143 116 L143 88" fill="none" stroke="#a5f3fc" stroke-width="4.2" stroke-linecap="round"/>
      <polygon points="115,58 123,74 107,74" fill="#ecfeff"/>
      <polygon points="87,77 93,90 81,90" fill="#67e8f9"/>
      <polygon points="143,77 149,90 137,90" fill="#67e8f9"/>
    `,
  },
  ursus: {
    body: ['#283652', '#172030', '#2e1218'],
    spine: '#131a29',
    lidTop: '#324466',
    accent: '#93c5fd',
    sec: '#ef4444',
    code: 'URS-09',
    en: 'URSUS & SAMI PASS',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <path d="M48 86 Q88 68 124 84 T182 74 L182 92 Q138 104 98 92 T48 102 Z" fill="#38bdf8" opacity="0.3"/>
      <polygon points="52,162 92,92 126,138 150,102 180,162" fill="#1e293b" stroke="#bfdbfe" stroke-width="2"/>
      <polygon points="92,92 106,114 78,114" fill="#f8fafc"/>
      <path d="M75 68 L155 68 L143 85 L87 85 Z" fill="#dc2626" stroke="#fecaca" stroke-width="1.5"/>
      <polygon points="115,72 120,77 115,82 110,77" fill="#fef08a"/>
    `,
  },
  victoria: {
    body: ['#382361', '#1e133b', '#291b10'],
    spine: '#180f30',
    lidTop: '#462c78',
    accent: '#c4b5fd',
    sec: '#fbbf24',
    code: 'VIC-10',
    en: 'VICTORIA PASS BOX',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="112" r="52" fill="url(#wGlow_victoria)" opacity="0.6"/>
      <rect x="91" y="88" width="48" height="76" fill="#17102e" stroke="#ddd6fe" stroke-width="2"/>
      <polygon points="115,58 145,90 85,90" fill="#7c3aed" stroke="#fde047" stroke-width="1.8"/>
      <circle cx="115" cy="118" r="16" fill="#1e1b4b" stroke="#fbbf24" stroke-width="2.4"/>
      <path d="M115 107 L115 118 L124 123" fill="none" stroke="#fef08a" stroke-width="2.4" stroke-linecap="round"/>
    `,
  },
  columbia: {
    body: ['#12385e', '#0c1e38', '#162640'],
    spine: '#09182e',
    lidTop: '#174573',
    accent: '#38bdf8',
    sec: '#fbbf24',
    code: 'CLB-11',
    en: 'COLUMBIA RHINE PASS',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="50" fill="url(#wGlow_columbia)" opacity="0.65"/>
      <ellipse cx="115" cy="116" rx="58" ry="20" transform="rotate(-24 115 116)" fill="none" stroke="#7dd3fc" stroke-width="2.4"/>
      <ellipse cx="115" cy="116" rx="58" ry="20" transform="rotate(24 115 116)" fill="none" stroke="#fde047" stroke-width="1.8"/>
      <circle cx="115" cy="116" r="20" fill="rgba(56,189,248,0.28)" stroke="#f0f9ff" stroke-width="2.2"/>
      <circle cx="115" cy="116" r="7" fill="#ffffff"/>
    `,
  },
  siracusa: {
    body: ['#572712', '#261217', '#17111e'],
    spine: '#210e12',
    lidTop: '#6b3117',
    accent: '#fb923c',
    sec: '#fde047',
    code: 'SRC-12',
    en: 'SIRACUSA & LATERANO',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <ellipse cx="115" cy="76" rx="42" ry="10" fill="none" stroke="#fde047" stroke-width="3.2"/>
      <path d="M75 158 L85 106 L100 122 L115 94 L130 122 L145 106 L155 158 Z" fill="rgba(42,16,10,0.85)" stroke="#fdba74" stroke-width="2.4"/>
      <polygon points="97,132 106,136 97,140" fill="#fde047"/>
      <polygon points="133,132 124,136 133,140" fill="#fde047"/>
    `,
  },
  codename: {
    body: ['#0f4538', '#082420', '#0a1829'],
    spine: '#061c18',
    lidTop: '#145747',
    accent: '#34d399',
    sec: '#22d3ee',
    code: 'TAG-13',
    en: 'SHORT CODENAME PASS',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="54" fill="url(#wGlow_codename)" opacity="0.5"/>
      <!-- operator ID tag: punched hole + chain, a redacted two-glyph codename, scan line -->
      <path d="M115 52 L115 70" stroke="#6ee7b7" stroke-width="1.6" stroke-dasharray="3 2.5"/>
      <path d="M78 74 L152 74 L162 84 L162 154 L152 164 L78 164 L68 154 L68 84 Z" fill="rgba(4,24,20,0.88)" stroke="#6ee7b7" stroke-width="2.2"/>
      <circle cx="115" cy="84" r="4.2" fill="#03120f" stroke="#6ee7b7" stroke-width="1.6"/>
      <text x="115" y="104" text-anchor="middle" fill="#6ee7b7" font-size="7.5" font-weight="800" letter-spacing="2.4" font-family="monospace">CODENAME</text>
      <rect x="84" y="111" width="28" height="28" rx="2" fill="#ecfdf5"/>
      <rect x="118" y="111" width="28" height="28" rx="2" fill="#ecfdf5" opacity="0.82"/>
      <rect x="76" y="124" width="78" height="2" fill="#22d3ee" opacity="0.9"/>
      <rect x="76" y="121" width="78" height="8" fill="#22d3ee" opacity="0.14"/>    `,
  },
  npc: {
    body: ['#4f3812', '#261c0c', '#29120c'],
    spine: '#21170a',
    lidTop: '#614516',
    accent: '#fbbf24',
    sec: '#f87171',
    code: 'NPC-14',
    en: 'PRTS STORY NPC BOX',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <path d="M61 82 L103 82 L113 94 L169 94 L169 156 L61 156 Z" fill="rgba(34,22,9,0.88)" stroke="#fbbf24" stroke-width="2.2"/>
      <g transform="rotate(-8 115 124)">
        <rect x="71" y="108" width="88" height="28" rx="3" fill="rgba(220,38,38,0.28)" stroke="#fca5a5" stroke-width="2.4"/>
        <text x="115" y="127" text-anchor="middle" fill="#fee2e2" font-size="12.5" font-weight="900" font-family="monospace">STORY NPC</text>
      </g>
    `,
  },

  enemy: {
    body: ['#3a1114', '#1f0b0e', '#0f0608'],
    spine: '#1a0709',
    lidTop: '#4a1519',
    accent: '#ef4444',
    sec: '#a3e635',
    code: 'HST-17',
    en: 'HOSTILE ARCHIVE',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_enemy)" opacity="0.55"/>
      <circle cx="115" cy="116" r="44" fill="none" stroke="#ef4444" stroke-width="2.2"/>
      <circle cx="115" cy="116" r="30" fill="none" stroke="#fca5a5" stroke-opacity="0.5" stroke-width="1.2" stroke-dasharray="3 3"/>
      <path d="M115 64 L115 88 M115 144 L115 168 M63 116 L87 116 M143 116 L167 116" stroke="#ef4444" stroke-width="2.4"/>
      <ellipse cx="115" cy="124" rx="18" ry="10" fill="#3f1d1d" stroke="#fca5a5" stroke-width="1.4"/>
      <polygon points="104,116 109,100 114,115" fill="#a3e635"/>
      <polygon points="113,114 119,96 124,114" fill="#bef264"/>
      <polygon points="122,116 127,104 131,117" fill="#a3e635"/>
      <circle cx="129" cy="126" r="2" fill="#fecaca"/>
    `,
  },
  infected: {
    body: ['#4a2410', '#26140a', '#120a06'],
    spine: '#1f1007',
    lidTop: '#5a2d12',
    accent: '#f97316',
    sec: '#fbbf24',
    code: 'INF-15',
    en: 'INFECTED ARCHIVE',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_infected)" opacity="0.6"/>
      <polygon points="115,62 130,110 115,150 100,110" fill="#fb923c" stroke="#fde68a" stroke-width="1.6"/>
      <polygon points="115,62 130,110 115,104" fill="#fed7aa" opacity="0.8"/>
      <polygon points="86,96 98,128 86,154 74,128" fill="#ea580c" stroke="#fdba74" stroke-width="1.4"/>
      <polygon points="146,90 160,124 146,152 132,124" fill="#f59e0b" stroke="#fde68a" stroke-width="1.4"/>
      <path d="M62 158 L168 158" stroke="#fdba74" stroke-width="2" opacity="0.7"/>
    `,
  },
  uninfected: {
    body: ['#0f3b3a', '#0a2224', '#08141a'],
    spine: '#071c1d',
    lidTop: '#134e4a',
    accent: '#2dd4bf',
    sec: '#e2e8f0',
    code: 'CLR-16',
    en: 'UNINFECTED CLEAR',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_uninfected)" opacity="0.6"/>
      <path d="M115 64 L156 80 L152 124 Q146 152 115 168 Q84 152 78 124 L74 80 Z" fill="rgba(6,32,32,0.85)" stroke="#5eead4" stroke-width="2.4"/>
      <rect x="108" y="92" width="14" height="46" rx="2" fill="#f0fdfa"/>
      <rect x="92" y="108" width="46" height="14" rx="2" fill="#f0fdfa"/>
    `,
  },
  cautus: {
    body: ['#4a2236', '#26131f', '#140a12'],
    spine: '#1f0e18',
    lidTop: '#5c2a44',
    accent: '#f9a8d4',
    sec: '#fb7185',
    code: 'CTS-17',
    en: 'CAUTUS KIN',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_cautus)" opacity="0.6"/>
      <path d="M98 108 Q86 66 96 54 Q108 62 106 108 Z" fill="#fdf2f8" stroke="#f9a8d4" stroke-width="2"/>
      <path d="M132 108 Q144 66 134 54 Q122 62 124 108 Z" fill="#fdf2f8" stroke="#f9a8d4" stroke-width="2"/>
      <path d="M99 100 Q93 74 97 64" stroke="#fb7185" stroke-width="3" fill="none"/>
      <path d="M131 100 Q137 74 133 64" stroke="#fb7185" stroke-width="3" fill="none"/>
      <circle cx="115" cy="132" r="28" fill="rgba(36,14,26,0.9)" stroke="#f9a8d4" stroke-width="2.2"/>
    `,
  },
  feline: {
    body: ['#2e1f4d', '#1a1230', '#0e0a1c'],
    spine: '#140d26',
    lidTop: '#3b2a63',
    accent: '#a78bfa',
    sec: '#f0abfc',
    code: 'FEL-18',
    en: 'FELINE KIN',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_feline)" opacity="0.6"/>
      <path d="M78 136 L84 74 L110 100 L120 100 L146 74 L152 136 Q115 170 78 136 Z" fill="rgba(20,12,38,0.9)" stroke="#c4b5fd" stroke-width="2.4"/>
      <path d="M88 88 L106 102" stroke="#f0abfc" stroke-width="2"/><path d="M142 88 L124 102" stroke="#f0abfc" stroke-width="2"/>
      <ellipse cx="100" cy="122" rx="8" ry="10" fill="#fde047"/><rect x="99" y="114" width="2" height="16" fill="#1a1230"/>
      <ellipse cx="130" cy="122" rx="8" ry="10" fill="#fde047"/><rect x="129" y="114" width="2" height="16" fill="#1a1230"/>
    `,
  },
  sarkaz: {
    body: ['#4d0f1f', '#260814', '#12040b'],
    spine: '#1d0610',
    lidTop: '#5e1427',
    accent: '#f43f5e',
    sec: '#a855f7',
    code: 'SKZ-19',
    en: 'SARKAZ KIN',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_sarkaz)" opacity="0.6"/>
      <path d="M92 120 Q66 104 72 68 Q84 92 102 104 Z" fill="#1c0710" stroke="#fda4af" stroke-width="2.2"/>
      <path d="M138 120 Q164 104 158 68 Q146 92 128 104 Z" fill="#1c0710" stroke="#fda4af" stroke-width="2.2"/>
      <circle cx="115" cy="128" r="26" fill="rgba(30,6,16,0.9)" stroke="#f43f5e" stroke-width="2.2"/>
      <path d="M103 126 L113 130 M127 126 L117 130" stroke="#f43f5e" stroke-width="3" stroke-linecap="round"/>
      <circle cx="115" cy="128" r="6" fill="#a855f7" opacity="0.8"/>
    `,
  },
  liberi: {
    body: ['#12324a', '#0b1e30', '#08121e'],
    spine: '#091828',
    lidTop: '#1b4566',
    accent: '#7dd3fc',
    sec: '#e0f2fe',
    code: 'LIB-20',
    en: 'LIBERI KIN',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_liberi)" opacity="0.6"/>
      <path d="M113 118 Q86 112 62 86 Q90 92 112 104 Z" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="1.6"/>
      <path d="M113 126 Q82 126 66 108 Q92 112 112 116 Z" fill="#bae6fd" stroke="#7dd3fc" stroke-width="1.4"/>
      <path d="M117 118 Q144 112 168 86 Q140 92 118 104 Z" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="1.6"/>
      <path d="M117 126 Q148 126 164 108 Q138 112 118 116 Z" fill="#bae6fd" stroke="#7dd3fc" stroke-width="1.4"/>
      <polygon points="115,98 124,124 115,152 106,124" fill="#0b1e30" stroke="#e0f2fe" stroke-width="2"/>
    `,
  },
  draconic: {
    body: ['#4a3108', '#291a06', '#140c04'],
    spine: '#1f1404',
    lidTop: '#5c3d0c',
    accent: '#fbbf24',
    sec: '#ef4444',
    code: 'DRC-21',
    en: 'DRACONIC KIN',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_draconic)" opacity="0.6"/>
      <path d="M96 106 Q82 84 88 60 Q100 82 106 100 Z" fill="#fde68a" stroke="#fbbf24" stroke-width="2"/>
      <path d="M134 106 Q148 84 142 60 Q130 82 124 100 Z" fill="#fde68a" stroke="#fbbf24" stroke-width="2"/>
      <ellipse cx="115" cy="130" rx="34" ry="24" fill="rgba(30,18,4,0.9)" stroke="#fbbf24" stroke-width="2.2"/>
      <ellipse cx="115" cy="130" rx="16" ry="12" fill="#ef4444"/>
      <ellipse cx="115" cy="130" rx="3" ry="11" fill="#1a0f03"/>
      <path d="M84 150 Q92 158 100 150 Q108 158 115 150 Q122 158 130 150 Q138 158 146 150" stroke="#fbbf24" stroke-width="1.6" fill="none" opacity="0.7"/>
    `,
  },
  aegirkin: {
    body: ['#0b2b4a', '#081a30', '#050e1e'],
    spine: '#061528',
    lidTop: '#103b63',
    accent: '#22d3ee',
    sec: '#818cf8',
    code: 'AEK-22',
    en: 'AEGIR KIN',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_aegirkin)" opacity="0.6"/>
      <path d="M115 62 Q136 92 136 118 Q136 146 115 160 Q94 146 94 118 Q94 92 115 62 Z" fill="rgba(6,22,40,0.88)" stroke="#67e8f9" stroke-width="2.2"/>
      <path d="M115 76 L115 150" stroke="#a5f3fc" stroke-width="1.6"/>
      <path d="M104 98 L115 108 L126 98 M102 118 L115 128 L128 118 M104 138 L115 146 L126 138" stroke="#818cf8" stroke-width="2" fill="none"/>
      <circle cx="146" cy="84" r="4" fill="none" stroke="#a5f3fc" stroke-width="1.4"/><circle cx="154" cy="70" r="2.5" fill="none" stroke="#a5f3fc" stroke-width="1.2"/>
    `,
  },
  sankta: {
    body: ['#4a3d10', '#2a220a', '#151106'],
    spine: '#1f1a06',
    lidTop: '#5c4c14',
    accent: '#fde047',
    sec: '#f8fafc',
    code: 'SNK-23',
    en: 'SANKTA KIN',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_sankta)" opacity="0.6"/>
      <ellipse cx="115" cy="80" rx="32" ry="9" fill="none" stroke="#fde047" stroke-width="4"/>
      <ellipse cx="115" cy="80" rx="32" ry="9" fill="none" stroke="#ffffff" stroke-width="1.2"/>
      <path d="M112 116 Q90 112 72 96 Q94 100 112 106 Z" fill="#f8fafc" opacity="0.9"/>
      <path d="M118 116 Q140 112 158 96 Q136 100 118 106 Z" fill="#f8fafc" opacity="0.9"/>
      <circle cx="115" cy="126" r="20" fill="rgba(36,30,8,0.9)" stroke="#fde047" stroke-width="2.2"/>
      <path d="M115 112 L115 140 M103 124 L127 124" stroke="#fef9c3" stroke-width="3" stroke-linecap="round"/>
    `,
  },
  canine: {
    body: ['#4a2a10', '#29170a', '#140c06'],
    spine: '#1f1207',
    lidTop: '#5c3414',
    accent: '#fb923c',
    sec: '#fde68a',
    code: 'CAN-24',
    en: 'LUPO VULPO PERRO',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_canine)" opacity="0.6"/>
      <path d="M90 104 L84 66 L106 92 Z" fill="#fed7aa" stroke="#fb923c" stroke-width="2"/>
      <path d="M140 104 L146 66 L124 92 Z" fill="#fed7aa" stroke="#fb923c" stroke-width="2"/>
      <ellipse cx="115" cy="136" rx="17" ry="14" fill="#fb923c" stroke="#fde68a" stroke-width="1.6"/>
      <ellipse cx="93" cy="112" rx="7" ry="9" fill="#fb923c" stroke="#fde68a" stroke-width="1.4"/>
      <ellipse cx="108" cy="102" rx="7" ry="9" fill="#fb923c" stroke="#fde68a" stroke-width="1.4"/>
      <ellipse cx="122" cy="102" rx="7" ry="9" fill="#fb923c" stroke="#fde68a" stroke-width="1.4"/>
      <ellipse cx="137" cy="112" rx="7" ry="9" fill="#fb923c" stroke="#fde68a" stroke-width="1.4"/>
    `,
  },
  kuranta: {
    body: ['#14381f', '#0b2114', '#06120a'],
    spine: '#081a0e',
    lidTop: '#1a4a28',
    accent: '#4ade80',
    sec: '#fde047',
    code: 'KRT-25',
    en: 'KURANTA KIN',
    tiers: ['N', 'R', 'SR', 'SSR', 'UR'],
    art: `
      <circle cx="115" cy="116" r="56" fill="url(#wGlow_kuranta)" opacity="0.6"/>
      <path d="M82 72 Q78 132 96 160 L110 156 Q96 128 100 84 L130 84 Q134 128 120 156 L134 160 Q152 132 148 72 Q115 60 82 72 Z" fill="rgba(8,30,16,0.9)" stroke="#86efac" stroke-width="2.2"/>
      <circle cx="92" cy="96" r="3" fill="#fde047"/><circle cx="90" cy="120" r="3" fill="#fde047"/><circle cx="96" cy="142" r="3" fill="#fde047"/>
      <circle cx="138" cy="96" r="3" fill="#fde047"/><circle cx="140" cy="120" r="3" fill="#fde047"/><circle cx="134" cy="142" r="3" fill="#fde047"/>
    `,
  },
};

const TIER_CHIPS = {
  N: { bg: '#e5e7eb', fg: '#1f2937', w: 18 },
  R: { bg: '#38bdf8', fg: '#ffffff', w: 18 },
  SR: { bg: '#a855f7', fg: '#ffffff', w: 22 },
  SSR: { bg: '#f59e0b', fg: '#1f1104', w: 28 },
  UR: { bg: 'UR_GRAD', fg: '#ffffff', w: 23 },
};

/**
 * Renders the crisp flat FRONT face SVG (230x310) used on the front plane of the true 3D box
 * AND for mini thumbnails in the shelf/store.
 */
export function getPackCoverSvg(theme, pack = null, options = {}) {
  const spec = BOX_SPECS[theme] || BOX_SPECS.standard;
  const uid = `${theme}_${options.idSuffix || 'm'}`;
  const mini = !!options.mini;
  const countBadgeText = options.countBadge || '1 枚入';
  const titleText = pack ? pack.coverName || pack.name : '';

  const rare = !!pack?.rare;
  const chips = rare ? spec.tiers.filter((t) => t !== 'N') : spec.tiers;
  const gap = 4;
  const totalW = chips.reduce((s, t) => s + TIER_CHIPS[t].w, 0) + gap * (chips.length - 1);
  let cx = (230 - totalW) / 2;
  const chipsSvg = chips.map((t) => {
    const st = TIER_CHIPS[t];
    const x = cx;
    cx += st.w + gap;
    const fill = st.bg === 'UR_GRAD' ? `url(#urChip_${uid})` : st.bg;
    return `
      <rect x="${x.toFixed(1)}" y="266" width="${st.w}" height="15" rx="3" fill="${fill}"/>
      <text x="${(x + st.w / 2).toFixed(1)}" y="276.8" text-anchor="middle" fill="${st.fg}" font-size="8.5" font-weight="900" font-family="sans-serif">${t}</text>
    `;
  }).join('');

  // Replace shared wGlow_ reference with unique per-instance ID so zero duplicate SVG IDs exist
  const artSvg = spec.art.replaceAll(`url(#wGlow_${theme})`, `url(#wGlow_${uid})`);

  return `
    <svg viewBox="0 0 230 310" class="foil-pack-svg" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="fBg_${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${spec.body[0]}"/>
          <stop offset="55%" stop-color="${spec.body[1]}"/>
          <stop offset="100%" stop-color="${spec.body[2]}"/>
        </linearGradient>
        ${rare ? `
          <linearGradient id="rareFrame_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#e2e8f0"/>
            <stop offset="35%" stop-color="#67e8f9"/>
            <stop offset="65%" stop-color="#c4b5fd"/>
            <stop offset="100%" stop-color="#f8fafc"/>
          </linearGradient>
        ` : ''}
        <radialGradient id="wGlow_${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${spec.accent}" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="${spec.accent}" stop-opacity="0"/>
        </radialGradient>
        ${!mini ? `
          <linearGradient id="urChip_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f43f5e"/>
            <stop offset="50%" stop-color="#fbbf24"/>
            <stop offset="100%" stop-color="#38bdf8"/>
          </linearGradient>
          <pattern id="haz_${uid}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="4" height="8" fill="${spec.accent}" fill-opacity="0.55"/>
          </pattern>
        ` : ''}
      </defs>

      <rect width="230" height="310" fill="url(#fBg_${uid})"/>

      <!-- Blueprint grid -->
      <g stroke="rgba(255,255,255,0.045)" stroke-width="0.8">
        <line x1="38" y1="0" x2="38" y2="310"/><line x1="115" y1="0" x2="115" y2="310"/><line x1="192" y1="0" x2="192" y2="310"/>
        <line x1="0" y1="60" x2="230" y2="60"/><line x1="0" y1="190" x2="230" y2="190"/>
      </g>

      <!-- Acrylic Window Frame -->
      <rect x="20" y="34" width="190" height="156" rx="7" fill="rgba(5,9,18,0.48)" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>
      <path d="M24 46 L24 38 L32 38 M206 46 L206 38 L198 38 M24 178 L24 186 L32 186 M206 178 L206 186 L198 186" fill="none" stroke="${spec.accent}" stroke-width="1.5"/>

      <!-- Bespoke Arknights Faction Artwork -->
      ${artSvg}

      ${!mini ? `
        <rect x="152" y="40" width="52" height="18" rx="4" fill="${spec.accent}"/>
        <text x="178" y="52.2" text-anchor="middle" fill="#07101c" font-size="9.5" font-weight="900" font-family="sans-serif">${countBadgeText}</text>

        <!-- Industrial Title Plate -->
        <rect x="20" y="198" width="190" height="60" rx="6" fill="rgba(7,11,20,0.78)" stroke="${spec.accent}" stroke-opacity="0.45" stroke-width="1"/>
        <rect x="20" y="198" width="4" height="60" fill="${spec.accent}"/>
        <text x="32" y="214" fill="${spec.sec}" font-size="8" font-weight="800" letter-spacing="1.4" font-family="monospace">${spec.en}</text>
        <text x="32" y="236" fill="#ffffff" font-size="16" font-weight="900" font-family="sans-serif">${titleText}</text>
        <text x="32" y="251" fill="#94a3b8" font-size="8" font-family="monospace">PRTS COLLECTOR PASS · ${spec.code}</text>

        ${chipsSvg}

        <!-- Bottom Hazard Strip -->
        <rect x="0" y="292" width="230" height="18" fill="rgba(0,0,0,0.45)"/>
        <rect x="14" y="297" width="60" height="8" fill="url(#haz_${uid})"/>
        <text x="218" y="304" text-anchor="end" fill="rgba(255,255,255,0.48)" font-size="7.5" font-family="monospace">RHODES ISLAND</text>
      ` : `
        <rect x="12" y="218" width="206" height="58" rx="6" fill="rgba(7,11,20,0.85)"/>
        <text x="115" y="255" text-anchor="middle" fill="#ffffff" font-size="22" font-weight="900" font-family="sans-serif">${titleText.slice(0, 5)}</text>
      `}
      ${rare ? `
        <!-- Rare variant: silver-holo frame + RARE sash (no N chip above) -->
        <rect x="3" y="3" width="224" height="304" rx="6" fill="none" stroke="url(#rareFrame_${uid})" stroke-width="5"/>
        <g transform="rotate(-38 40 40)">
          <rect x="-20" y="30" width="130" height="${mini ? 26 : 18}" fill="url(#rareFrame_${uid})"/>
          <text x="45" y="${mini ? 49 : 43}" text-anchor="middle" fill="#0b1220" font-size="${mini ? 18 : 11}" font-weight="900" letter-spacing="2" font-family="sans-serif">${mini ? '稀有' : 'RARE'}</text>
        </g>
      ` : ''}
    </svg>
  `;
}

/**
 * 3D pass box = two rigid parts sharing one seam:
 *   - body: front (cover art) / back / left / right / bottom + an inner light well on its open top
 *   - cap:  front band / back / left / right / roof, pivoting on the right-front seam corner
 * The tear tape sits exactly on that seam (top band of the body front + right side), so tearing
 * it is what physically separates the cap from the body.
 *
 * options.tearable: render the draggable tape pieces (stage). Without it the tape is decorative.
 */
export function renderBox3DHtml(pack, options = {}) {
  const spec = BOX_SPECS[pack.theme] || BOX_SPECS.standard;
  const uid = options.idSuffix || 'b3d';
  const countBadge = options.countBadge || '1 枚入';
  const tearable = !!options.tearable;
  const ids = {
    cube: options.cubeId || `cube_${uid}`,
    cap: options.lidId || `cap_${uid}`,
    cavity: options.cavityId || `cavity_${uid}`,
  };
  const tapeText = '<span>PRTS SEAL</span><b>▸</b><span>沿此撕开</span><b>▸</b>'.repeat(3);

  return `
    <div class="box3d-scene ${options.isStage ? 'is-stage' : ''}" style="--b-acc:${spec.accent};--b-sec:${spec.sec};--b-spine:${spec.spine};--b-lid:${spec.lidTop};--b-body:${spec.body[1]};">
      <div class="box3d-cube" id="${ids.cube}">
        <div class="bx-body">
          <div class="bx-face bx-bottom"></div>
          <div class="bx-face bx-back"><div class="back-label">RHODES ISLAND<br/>PRTS PASS BOX<br/>${spec.code}</div></div>
          <div class="bx-face bx-left"><div class="spine-vtext">ARKNIGHTS // PASS · ${spec.code}</div><div class="spine-barcode"></div></div>
          <div class="bx-face bx-right">
            <div class="bx-tape bx-tape-side" data-tape-side><div class="bx-tape-print">${tapeText}</div></div>
            <div class="spine-vtext">${spec.en}</div>
            <div class="spine-bar-bot"></div>
          </div>
          <div class="bx-face bx-cavity" id="${ids.cavity}"></div>
          <div class="bx-face bx-front">
            ${getPackCoverSvg(pack.theme, pack, { idSuffix: uid, countBadge })}
            <div class="box-holo-prism"></div>
            <div class="bx-wedge" data-wedge></div>
            <div class="bx-tape" data-tape><div class="bx-tape-print">${tapeText}</div></div>
            <div class="bx-tab" data-tab><span>撕</span></div>
            ${tearable ? `
              <div class="bx-ribbon" data-ribbon><div class="bx-tape-print">${tapeText}</div><i class="bx-ribbon-grip"></i></div>
              <i class="bx-seam-mark" data-seam="l"></i><i class="bx-seam-mark is-r" data-seam="r"></i>
            ` : ''}
          </div>
        </div>
        <div class="bx-cap" id="${ids.cap}">
          <div class="bx-face cap-back"></div>
          <div class="bx-face cap-left"></div>
          <div class="bx-face cap-right"></div>
          <div class="bx-face cap-roof"><span class="cap-roof-mark"></span><span class="cap-roof-txt">ARKNIGHTS</span></div>
          <div class="bx-face cap-front"><span class="cap-code">PRTS // ${spec.code}</span><span class="cap-mark"></span></div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Poses a box rendered by renderBox3DHtml at tear progress `prog` (0..1): the torn part of the tape leaves
 * the seam and becomes the ribbon, the cap's left end lifts around its right-front corner, and the light
 * wedge fills exactly the resulting gap. Shared by the home box and the unboxing stage.
 */
export function setBoxTearPose(sceneEl, prog) {
  const q = (sel) => sceneEl.querySelector(sel);
  const bw = q('.bx-front').offsetWidth;
  const angleDeg = prog * 7;

  sceneEl.classList.toggle('tearing', prog > 0);
  sceneEl.style.setProperty('--tear', `${(prog * 100).toFixed(2)}%`);
  sceneEl.style.setProperty('--rib-len', `${Math.min(prog * bw * 0.9, bw * 0.42).toFixed(1)}px`);
  sceneEl.style.setProperty('--rib-rz', `${(-(12 + prog * 18)).toFixed(1)}deg`);
  sceneEl.style.setProperty('--wedge-h', `${(bw * Math.tan((angleDeg * Math.PI) / 180)).toFixed(1)}px`);
  q('[data-ribbon]').style.opacity = prog > 0.01 ? '1' : '0';
  q('[data-tab]').style.opacity = prog > 0.01 ? '0' : '1';
  q('[data-tape-side]').style.opacity = prog > 0.97 ? '0' : '1';
  q('.bx-cap').style.transform = `rotateZ(${angleDeg.toFixed(2)}deg)`; // positive = clockwise = left end up
  q('.bx-cavity').style.opacity = Math.min(1, prog * 1.3).toFixed(2);
}
