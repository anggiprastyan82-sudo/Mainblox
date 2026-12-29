import React from 'react';

export function MainbloxLogo({ className = 'w-11 h-11', customUrl }: { className?: string; customUrl?: string }) {
  if (customUrl && (customUrl.startsWith('http') || customUrl.startsWith('data:image/'))) {
    return (
      <img
        src={customUrl}
        alt="Logo MAINBLOX"
        referrerPolicy="no-referrer"
        className={`${className} rounded-2xl object-cover border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] bg-white`}
      />
    );
  }
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Logo MAINBLOX"
    >
      {/* Hard comic shadow */}
      <rect x="6" y="9" width="52" height="52" rx="16" fill="#0C331D" />
      {/* Rounded emerald tile */}
      <rect
        x="5"
        y="4"
        width="52"
        height="52"
        rx="16"
        fill="#1AC85B"
        stroke="#0C331D"
        strokeWidth="4"
      />
      {/* Subtle glossy highlight */}
      <path d="M16 14C22 10 38 10 44 14" stroke="#7BF2A4" strokeWidth="3.5" strokeLinecap="round" />
      {/* White tilted hex coin */}
      <polygon
        points="31,14 45,22 45,38 31,46 17,38 17,22"
        fill="#FFFFFF"
        stroke="#0C331D"
        strokeWidth="3.5"
        strokeLinejoin="round"
        transform="rotate(-8 31 30)"
      />
      {/* Center square hole */}
      <rect
        x="26"
        y="25"
        width="10"
        height="10"
        rx="1.5"
        fill="#15B853"
        stroke="#0C331D"
        strokeWidth="3"
        transform="rotate(-8 31 30)"
      />
    </svg>
  );
}

export function RobuxHexIcon({ className = 'w-24 h-24' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Outer golden hexagon */}
      <polygon
        points="60,8 106,34 106,86 60,112 14,86 14,34"
        fill="#F9B826"
        stroke="#0C331D"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      {/* Inner white ring */}
      <polygon
        points="60,23 92,41.5 92,78.5 60,97 28,78.5 28,41.5"
        fill="#FFFFFF"
        stroke="#0C331D"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      {/* Inner gold body */}
      <polygon
        points="60,33 83,46.5 83,73.5 60,87 37,73.5 37,46.5"
        fill="#FBBF24"
        stroke="#0C331D"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      {/* Shine arc */}
      <path d="M36 41L58 29L74 37" stroke="#FFF8D6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      {/* Center square */}
      <rect
        x="48"
        y="48"
        width="24"
        height="24"
        rx="3"
        fill="#FFFFFF"
        stroke="#0C331D"
        strokeWidth="5"
      />
    </svg>
  );
}

/**
 * Original comic-inspired boxy-cat gamer mascot illustration matching MAINBLOX aesthetic
 */
export function MascotHeroIllustration({ className = 'w-44 h-44', customUrl }: { className?: string; customUrl?: string }) {
  if (customUrl && (customUrl.startsWith('http') || customUrl.startsWith('data:image/'))) {
    return (
      <img
        src={customUrl}
        alt="Ilustrasi Maskot MAINBLOX"
        referrerPolicy="no-referrer"
        className={`${className} object-contain drop-shadow-[0_6px_0_#0C331D]`}
      />
    );
  }
  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Maskot gamer MAINBLOX"
    >
      {/* Floating sparkles */}
      <path d="M26 58L30 48L34 58L44 62L34 66L30 76L26 66L16 62L26 58Z" fill="#F9DC3B" stroke="#0C331D" strokeWidth="3" strokeLinejoin="round" />
      <path d="M206 42L209 35L212 42L219 45L212 48L209 55L206 48L199 45L206 42Z" fill="#FFFFFF" stroke="#0C331D" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="204" cy="112" r="6" fill="#F9DC3B" stroke="#0C331D" strokeWidth="3" />

      {/* Ground shadow */}
      <ellipse cx="122" cy="218" rx="64" ry="12" fill="#0C331D" opacity="0.28" />

      {/* Legs / dark jogger pants */}
      <rect x="86" y="168" width="30" height="36" rx="8" fill="#13221A" stroke="#0C331D" strokeWidth="5" />
      <rect x="128" y="168" width="30" height="36" rx="8" fill="#13221A" stroke="#0C331D" strokeWidth="5" />
      {/* Green stripe on pants */}
      <rect x="92" y="176" width="5" height="20" rx="2.5" fill="#4ADE80" />
      <rect x="147" y="176" width="5" height="20" rx="2.5" fill="#4ADE80" />

      {/* Chunky sneakers */}
      <path d="M74 202C74 195 82 191 95 191H114C118 191 121 195 121 200V212C121 215 118 218 114 218H80C76 218 74 214 74 202Z" fill="#13221A" stroke="#0C331D" strokeWidth="5" />
      <rect x="76" y="209" width="43" height="7" rx="3" fill="#FFFFFF" stroke="#0C331D" strokeWidth="3" />
      <path d="M84 197L96 202" stroke="#4ADE80" strokeWidth="4" strokeLinecap="round" />

      <path d="M124 200C124 195 127 191 131 191H151C163 191 171 196 171 204C171 214 168 218 164 218H131C127 218 124 215 124 212V200Z" fill="#13221A" stroke="#0C331D" strokeWidth="5" />
      <rect x="126" y="209" width="43" height="7" rx="3" fill="#FFFFFF" stroke="#0C331D" strokeWidth="3" />
      <path d="M142 197L156 202" stroke="#4ADE80" strokeWidth="4" strokeLinecap="round" />

      {/* Left arm raised waving/cheering */}
      <path d="M78 128L46 106L62 84L92 112" fill="#16281F" stroke="#0C331D" strokeWidth="5" strokeLinejoin="round" />
      <rect x="44" y="72" width="24" height="24" rx="7" fill="#F2C89B" stroke="#0C331D" strokeWidth="5" transform="rotate(-12 56 84)" />

      {/* Right arm holding hex coin */}
      <path d="M164 128L188 148L172 164L152 146" fill="#16281F" stroke="#0C331D" strokeWidth="5" strokeLinejoin="round" />
      <rect x="164" y="144" width="22" height="22" rx="6" fill="#F2C89B" stroke="#0C331D" strokeWidth="5" />
      {/* Mini golden Robux-style coin */}
      <polygon points="184,126 198,134 198,150 184,158 170,150 170,134" fill="#F9DC3B" stroke="#0C331D" strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="180" y="138" width="8" height="8" rx="1" fill="#FFFFFF" stroke="#0C331D" strokeWidth="2.5" />

      {/* Hoodie torso */}
      <rect x="78" y="114" width="88" height="62" rx="18" fill="#13221A" stroke="#0C331D" strokeWidth="5" />
      {/* Hoodie neon drawstrings */}
      <path d="M108 118V142" stroke="#4ADE80" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M134 118V138" stroke="#4ADE80" strokeWidth="4.5" strokeLinecap="round" />
      {/* Pocket + mini logo */}
      <path d="M98 156H146L150 170H94L98 156Z" fill="#0C331D" stroke="#22C55E" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points="122,126 131,131 131,141 122,146 113,141 113,131" fill="#4ADE80" stroke="#0C331D" strokeWidth="2.5" />

      {/* Cardboard Boxy-Cat Head */}
      {/* Cat Ears */}
      <polygon points="74,56 84,22 108,46" fill="#D59E63" stroke="#0C331D" strokeWidth="5" strokeLinejoin="round" />
      <polygon points="84,48 88,33 100,45" fill="#F2C89B" />
      <polygon points="168,54 158,20 134,44" fill="#C48C52" stroke="#0C331D" strokeWidth="5" strokeLinejoin="round" />
      <polygon points="158,46 153,31 142,43" fill="#E8B987" />

      {/* Box side face (3D depth) */}
      <polygon points="162,48 182,58 178,118 158,114" fill="#B57B43" stroke="#0C331D" strokeWidth="5" strokeLinejoin="round" />
      {/* Box main front face */}
      <rect x="66" y="46" width="98" height="72" rx="10" fill="#DEAB72" stroke="#0C331D" strokeWidth="5" transform="rotate(-3 115 82)" />
      {/* Box tape strip on forehead */}
      <rect x="102" y="44" width="24" height="16" rx="2" fill="#F5D7A8" opacity="0.8" transform="rotate(-3 114 52)" />

      {/* Pixel Sunglasses */}
      <rect x="74" y="68" width="38" height="26" rx="6" fill="#0B1811" stroke="#0C331D" strokeWidth="4.5" transform="rotate(-3 93 81)" />
      <rect x="120" y="65" width="38" height="26" rx="6" fill="#0B1811" stroke="#0C331D" strokeWidth="4.5" transform="rotate(-3 139 78)" />
      <rect x="111" y="75" width="11" height="6" fill="#0C331D" />
      {/* Glowing pixel happy eyes ^ ^ */}
      <path d="M84 85L92 77L100 84" stroke="#4ADE80" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M130 82L138 74L146 81" stroke="#4ADE80" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Cute cat mouth */}
      <path d="M108 102C111 107 116 107 119 102C122 107 127 107 130 102" stroke="#0C331D" strokeWidth="4" strokeLinecap="round" fill="none" />
      {/* Pink blush */}
      <ellipse cx="82" cy="99" rx="6" ry="3.5" fill="#F87171" opacity="0.55" />
      <ellipse cx="150" cy="96" rx="6" ry="3.5" fill="#F87171" opacity="0.55" />
    </svg>
  );
}

/**
 * Original gaming-themed empty-state illustration ("Produk Segera Hadir!")
 */
export function EmptyCatalogIllustration({ className = 'w-60 h-48' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 210"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Ilustrasi produk segera hadir"
    >
      {/* Soft mint backdrop blob */}
      <ellipse cx="140" cy="120" rx="112" ry="72" fill="#E3F9EB" />
      <ellipse cx="140" cy="176" rx="82" ry="12" fill="#0C331D" opacity="0.12" />

      {/* Floating stars & pluses */}
      <path d="M44 74L48 64L52 74L62 78L52 82L48 92L44 82L34 78L44 74Z" fill="#F9DC3B" stroke="#0C331D" strokeWidth="3" strokeLinejoin="round" />
      <path d="M226 56L229 48L232 56L240 59L232 62L229 70L226 62L218 59L226 56Z" fill="#1AC85B" stroke="#0C331D" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="238" cy="120" r="8" fill="#F9DC3B" stroke="#0C331D" strokeWidth="3" />
      <circle cx="52" cy="134" r="6" fill="#FFFFFF" stroke="#0C331D" strokeWidth="3" />

      {/* Open loot crate base */}
      <rect x="86" y="112" width="108" height="62" rx="12" fill="#1AC85B" stroke="#0C331D" strokeWidth="5" />
      <rect x="98" y="128" width="84" height="32" rx="6" fill="#159E49" stroke="#0C331D" strokeWidth="3.5" />
      {/* Center emblem on crate */}
      <polygon points="140,132 151,138 151,150 140,156 129,150 129,138" fill="#FFFFFF" stroke="#0C331D" strokeWidth="3" strokeLinejoin="round" />
      <rect x="136.5" y="140.5" width="7" height="7" rx="1" fill="#F9DC3B" stroke="#0C331D" strokeWidth="2" />

      {/* Open crate flaps */}
      <path d="M84 114L62 94L126 84L138 112Z" fill="#4ADE80" stroke="#0C331D" strokeWidth="5" strokeLinejoin="round" />
      <path d="M196 114L218 94L154 84L142 112Z" fill="#22C55E" stroke="#0C331D" strokeWidth="5" strokeLinejoin="round" />

      {/* Peeking boxy-cat mascot inside crate */}
      <polygon points="110,64 114,42 132,58" fill="#D59E63" stroke="#0C331D" strokeWidth="4.5" strokeLinejoin="round" />
      <polygon points="170,64 166,42 148,58" fill="#C48C52" stroke="#0C331D" strokeWidth="4.5" strokeLinejoin="round" />
      <rect x="104" y="56" width="72" height="54" rx="10" fill="#DEAB72" stroke="#0C331D" strokeWidth="5" />
      {/* Curious pixel sunglasses */}
      <rect x="112" y="71" width="24" height="18" rx="4" fill="#0B1811" stroke="#0C331D" strokeWidth="3.5" />
      <rect x="144" y="71" width="24" height="18" rx="4" fill="#0B1811" stroke="#0C331D" strokeWidth="3.5" />
      <rect x="135" y="78" width="10" height="4" fill="#0C331D" />
      <rect x="120" y="77" width="8" height="6" rx="1" fill="#4ADE80" />
      <rect x="152" y="77" width="8" height="6" rx="1" fill="#4ADE80" />
      <path d="M133 98C136 101 144 101 147 98" stroke="#0C331D" strokeWidth="3.5" strokeLinecap="round" />

      {/* Little clock badge floating near top-right */}
      <circle cx="196" cy="54" r="20" fill="#F9DC3B" stroke="#0C331D" strokeWidth="4.5" />
      <path d="M196 44V55L204 59" stroke="#0C331D" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
