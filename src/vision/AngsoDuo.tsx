import { useId } from 'react'

// Original line art. A pair of geese and a woven N follow the same centre line.
export function AngsoDuo() {
  const key = useId().replace(/[^a-z0-9]/gi, '')
  const metal = 'url(#' + key + 'metal)'
  const pearl = 'url(#' + key + 'pearl)'
  return (
    <svg
      className="angso"
      viewBox="0 0 400 120"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={key + 'metal'} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--silk-hi)" />
          <stop offset=".46" stopColor="var(--silk)" />
          <stop offset=".71" stopColor="var(--silk-hi)" />
          <stop offset="1" stopColor="var(--silk)" />
        </linearGradient>
        <linearGradient id={key + 'pearl'} x1=".1" y1=".9" x2=".8" y2=".2">
          <stop stopColor="var(--quill)" />
          <stop offset=".5" stopColor="var(--silk-hi)" />
          <stop offset="1" stopColor="var(--silk)" />
        </linearGradient>
        <g id={key + 'bird'}>
          <path
            d="M1 89H63M9 94H97M66 99H164M101 94H186M157 89H193"
            stroke={metal}
            strokeWidth=".9"
          />
          <path d="M20 89l8-3 8 3-8 3zM47 89l5-2 5 2-5 2zM79 99l9-2 9 2-9 2z" fill="var(--silk)" />
          <path
            d="M161 35c5-2 9 0 12 4l10 4-11 1c-4-1-7-4-10-1-9 9 14 16 14 31 0 15-17 18-45 16-24-2-40-9-50-23 20 9 41-4 60 7 8 4 22 2 17-7-5-10-18-23 3-32Z"
            fill="var(--feather)"
            stroke={metal}
            strokeWidth="1.5"
          />
          <path d="M171 39l12 4-11 1-3-2z" fill={metal} />
          <circle cx="166.5" cy="39" r="1.6" fill="var(--silk-hi)" />
          <path
            d="M155 47c0 10 15 17 13 28-1 10-14 10-22 8 12 1 20-5 18-13-2-7-10-14-9-23Z"
            fill={pearl}
          />
          <path
            d="M147 78c-10-21-36-25-53-31-16-6-23-13-30-17 10 31 36 55 83 48Z"
            fill="var(--feather)"
            stroke={pearl}
            strokeWidth="1.5"
          />
          <path
            d="M77 43c19 20 49 13 63 29-19-10-45-3-63-29Zm12 16c19 11 37 7 49 16-17-5-30 2-49-16Z"
            fill={pearl}
          />
          <path
            d="M87 47c-6-5-11-13-14-21 22 19 58 12 66 41M100 47c-6-4-10-8-12-11 13 9 43 7 47 25M104 52c8-1 20 2 26 8M119 81c7 4 17 6 27 5"
            stroke={metal}
            strokeWidth="1.25"
          />
          <path
            d="M93 69c-30-5-50-17-50-32 0-11 13-13 16-5 3 8-6 11-9 6-1-2 1-4 3-3M83 73C60 74 50 58 34 65c-13 5-6 18 1 14 4-2 0-8-2-4M49 50c-10-4-16-5-21-14 10-1 17 5 21 14ZM76 77c-13 7-26 3-33-7 12-2 23 0 33 7Z"
            stroke="var(--quill)"
            strokeWidth="1.2"
          />
          <path
            d="M18 65q1-8 5-12-1 10 7 5-3 6-12 7ZM62 58c-7-2-11-7-10-13 6 1 7 6 10 13ZM126 39c-9-2-13-8-15-13 7 0 13 5 15 13Z"
            fill={pearl}
          />
          <path
            d="M175 22c-18 0-32 9-36 23m0 0c2-12-11-12-8-21 2-8 12-4 8 1-1 2-4 0-2-1m7 8c-1-8 3-15 12-16-2 7-6 12-12 16Z"
            stroke={metal}
          />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <path
              key={i}
              transform={'rotate(' + 45 * i + ' 36 53)'}
              d="M36 44q4 5 0 8-4-4 0-8Z"
              fill={metal}
            />
          ))}
          <path
            d="M54 15l1.6 6.4L62 23l-6.4 1.6L54 31l-1.6-6.4L46 23l6.4-1.6zM83 14l1 4 4 1-4 1-1 4-1-4-4-1 4-1z"
            fill={metal}
          />
          <path d="M186 92c-20 18-43 22-72 13 29 3 37-6 40 0" stroke={pearl} />
        </g>
      </defs>
      <use href={'#' + key + 'bird'} />
      <use href={'#' + key + 'bird'} transform="translate(400 0) scale(-1 1)" />
      <g stroke={metal}>
        <path d="M200 14c0 22 16 26 16 44 0 14-12 18-16 37-4-19-16-23-16-37 0-18 16-22 16-44Z" />
        <path d="M200 26c0 12 12 21 12 32s-8 16-12 26c-4-10-12-15-12-26s12-20 12-32Z" />
        <path d="M178 107q14-3 22-10 8 7 22 10l-22-4Z" />
      </g>
      <path d="M200 36l3 16 9 6-9 4-3 15-3-15-9-4 9-6Z" fill={pearl} />
      <g className="angso-star" fill="var(--silk-hi)">
        <path d="M200 0q0 10 11 11-11 1-11 11-1-10-11-11 10-1 11-11Z" />
        <path d="M174 22l5-1 1-5 1 5 5 1-5 1-1 5-1-5ZM226 22l-5-1-1-5-1 5-5 1 5 1 1 5 1-5Z" />
      </g>
      <path
        className="angso-wave"
        d="M1 89H80M80 94H186M214 94H329M329 89H399"
        stroke="var(--silk-hi)"
        strokeWidth="1.7"
      />
    </svg>
  )
}
