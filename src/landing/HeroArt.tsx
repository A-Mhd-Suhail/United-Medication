/* Hero artwork: pale sky-blue silk ribbons crossed by fine champagne-gold lines, a curved teal band behind the
 * navigation and a faint ECG trace. Pure SVG (no raster image), so it scales sharply and loads instantly. */

const GOLD_LINES = [
  'M 4 150 C 96 112 196 176 262 292 C 312 380 372 462 500 548',
  'M -6 236 C 70 214 142 270 196 346 C 252 426 316 500 410 566',
  'M 60 90 C 140 120 196 196 226 276 C 244 326 250 372 240 416',
  'M 1004 130 C 920 116 850 170 806 244 C 758 326 668 384 566 418',
  'M 1004 214 C 950 220 906 276 878 336 C 850 394 792 446 706 488',
  'M 880 70 C 926 108 970 160 1004 178',
  'M 30 310 C 100 300 160 336 202 398',
];

const STRANDS_L = [
  'M 0 112 C 100 84 214 150 276 262 C 328 358 366 440 470 536',
  'M 0 138 C 96 120 196 176 252 270 C 306 360 346 444 436 540',
  'M 20 190 C 100 190 160 250 204 326 C 248 402 310 482 396 556',
  'M 54 76 C 160 100 242 200 290 308 C 322 380 324 450 296 548',
  'M 0 268 C 60 258 126 304 170 366 C 214 428 262 500 330 566',
];
const STRANDS_R = [
  'M 1000 100 C 898 88 806 144 750 238 C 706 312 650 352 574 392',
  'M 1000 130 C 906 124 826 178 778 252 C 730 326 674 372 598 406',
  'M 1000 196 C 936 204 884 262 852 326 C 820 390 770 436 690 474',
  'M 1000 232 C 946 244 902 296 872 352 C 844 404 798 446 730 480',
];

export default function HeroArt() {
  return (
    <svg className="pointer-events-none absolute inset-x-0 top-0 h-[78%] w-full" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMin slice" aria-hidden focusable="false">
      <defs>
        <linearGradient id="ha-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.55" stopColor="#F1F7FA" />
          <stop offset="1" stopColor="#DCEAF2" />
        </linearGradient>
        <radialGradient id="ha-center" cx="50%" cy="40%" r="46%">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="0.6" stopColor="#FFFFFF" stopOpacity="0.8" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ha-blueA" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5C9DC6" stopOpacity="0.62" />
          <stop offset="0.55" stopColor="#8DBFDD" stopOpacity="0.44" />
          <stop offset="1" stopColor="#CFE5F1" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id="ha-blueB" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#A8CFE4" stopOpacity="0.52" />
          <stop offset="1" stopColor="#E3F0F7" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id="ha-blueR" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6AA6CA" stopOpacity="0.6" />
          <stop offset="0.6" stopColor="#9CC8E0" stopOpacity="0.4" />
          <stop offset="1" stopColor="#D4E8F2" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id="ha-gold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#B59655" stopOpacity="0.2" />
          <stop offset="0.5" stopColor="#D8C18B" stopOpacity="1" />
          <stop offset="1" stopColor="#B59655" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id="ha-teal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8FBBCB" />
          <stop offset="0.65" stopColor="#6FA3B7" />
          <stop offset="1" stopColor="#A6CBD8" />
        </linearGradient>
        <radialGradient id="ha-warm" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#F4E2A8" stopOpacity="0.85" />
          <stop offset="1" stopColor="#F4E2A8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ha-cyan" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#9FD6EE" stopOpacity="0.8" />
          <stop offset="1" stopColor="#9FD6EE" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ha-grid-fade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="ha-grid-mask"><rect x="560" y="300" width="400" height="230" fill="url(#ha-grid-fade)" /></mask>
        <pattern id="ha-grid" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M14 0H0V14" fill="none" stroke="#8DBBD6" strokeWidth="0.5" strokeOpacity="0.55" />
        </pattern>
        <filter id="ha-soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="2.4" /></filter>
        <filter id="ha-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16" /></filter>
        <filter id="ha-line-glow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.2" /></filter>
      </defs>

      <rect width="1000" height="560" fill="url(#ha-sky)" />

      {/* Left silk ribbons */}
      <g filter="url(#ha-soft)">
        <path d="M 0 84 C 110 60 214 146 276 260 C 326 354 366 440 478 548 L 436 556 C 318 470 268 390 212 300 C 150 198 70 152 0 164 Z" fill="url(#ha-blueA)" />
        <path d="M 0 170 C 92 176 154 252 192 336 C 232 420 304 500 410 566 L 250 566 C 168 486 98 406 0 336 Z" fill="url(#ha-blueB)" />
        <path d="M 36 52 C 164 74 254 200 304 330 C 342 432 332 506 282 566 L 262 566 C 300 484 298 414 262 332 C 204 206 118 130 18 100 Z" fill="url(#ha-blueA)" opacity="0.7" />
        <path d="M 0 250 C 70 244 134 292 178 354 C 222 416 270 492 336 566 L 300 566 C 236 500 190 440 144 384 C 100 330 48 296 0 300 Z" fill="url(#ha-blueB)" opacity="0.9" />
      </g>
      {/* Right silk ribbons */}
      <g filter="url(#ha-soft)">
        <path d="M 1000 70 C 880 56 790 126 728 228 C 688 296 640 328 560 374 L 598 404 C 700 352 764 300 806 236 C 862 152 940 124 1000 144 Z" fill="url(#ha-blueR)" />
        <path d="M 1000 166 C 930 188 880 250 850 318 C 820 388 760 440 678 470 L 700 506 C 794 474 866 412 906 340 C 944 270 972 240 1000 238 Z" fill="url(#ha-blueR)" opacity="0.9" />
        <path d="M 1000 250 C 950 268 904 322 876 376 C 846 434 790 486 716 516 L 740 566 L 1000 566 Z" fill="url(#ha-blueB)" opacity="0.8" />
      </g>

      {/* Fine silk strands */}
      <g fill="none" strokeLinecap="round">
        {STRANDS_L.map((d, i) => <path key={d} d={d} stroke={i % 2 ? '#FFFFFF' : '#6FA8CB'} strokeWidth="0.7" strokeOpacity={i % 2 ? 0.7 : 0.55} />)}
        {STRANDS_R.map((d, i) => <path key={d} d={d} stroke={i % 2 ? '#FFFFFF' : '#6FA8CB'} strokeWidth="0.7" strokeOpacity={i % 2 ? 0.7 : 0.55} />)}
      </g>

      {/* Soft clear centre so the headline sits on air */}
      <rect width="1000" height="560" fill="url(#ha-center)" />

      {/* Gold lines */}
      <g fill="none" strokeLinecap="round">
        {GOLD_LINES.map((d, i) => (
          <g key={d}>
            <path d={d} stroke="#D8C18B" strokeWidth="3" strokeOpacity="0.28" filter="url(#ha-line-glow)" />
            <path d={d} stroke="url(#ha-gold)" strokeWidth={i < 2 ? 1.6 : 1} />
          </g>
        ))}
      </g>

      {/* Warm and cool light spots */}
      <circle cx="330" cy="388" r="62" fill="url(#ha-warm)" filter="url(#ha-glow)" />
      <circle cx="936" cy="372" r="56" fill="url(#ha-warm)" filter="url(#ha-glow)" opacity="0.8" />
      <ellipse cx="800" cy="440" rx="180" ry="70" fill="url(#ha-cyan)" filter="url(#ha-glow)" opacity="0.8" />

      {/* ECG trace over a faint grid */}
      <g mask="url(#ha-grid-mask)"><rect x="560" y="300" width="400" height="230" fill="url(#ha-grid)" /></g>
      <path d="M 590 438 L 664 438 L 676 428 L 690 450 L 706 438 L 744 438 L 756 412 L 768 466 L 784 352 L 800 470 L 814 420 L 826 438 L 874 438 L 886 430 L 900 444 L 960 444"
        fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" strokeOpacity="0.9" filter="url(#ha-line-glow)" />
      <path d="M 590 438 L 664 438 L 676 428 L 690 450 L 706 438 L 744 438 L 756 412 L 768 466 L 784 352 L 800 470 L 814 420 L 826 438 L 874 438 L 886 430 L 900 444 L 960 444"
        fill="none" stroke="#9FCBE2" strokeWidth="0.9" strokeLinejoin="round" strokeLinecap="round" />

      {/* Teal band behind the navigation, with a gold hairline on its lower edge */}
      <path d="M 0 0 L 1000 0 L 1000 6 C 880 40 700 56 500 56 C 300 56 120 40 0 6 Z" fill="url(#ha-teal)" />
      <path d="M 0 6 C 120 40 300 56 500 56 C 700 56 880 40 1000 6" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.2" />
      <path d="M 0 3 C 120 37 300 53 500 53 C 700 53 880 37 1000 3" fill="none" stroke="url(#ha-gold)" strokeWidth="1" />
    </svg>
  );
}
