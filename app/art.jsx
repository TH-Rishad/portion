export default function Dish({ i }) {
  const salad = (
    <g>
      <path
        d="M12 46Q4 36 15 34Q12 21 23 24Q30 12 36 25Q43 15 50 25Q53 12 64 22Q75 18 74 32Q89 29 81 49Z"
        fill="#559747"
      />
      <path d="M15 45Q7 24 35 42Q26 22 42 26L53 47Q57 25 75 32L78 50" fill="#9dcc52" />
      <g fill="#ef6647">
        <circle cx="27" cy="34" r="9" />
        <circle cx="58" cy="41" r="8" />
      </g>
      <path d="M21 32q4-5 9-4M53 39l4-2" stroke="#ffb09a" strokeWidth="3" strokeLinecap="round" />
      <path d="M62 39Q37 35 49 14Q63 16 62 39" fill="#327351" />
      <g fill="#fff3c7">
        <path d="M34 29l9-4 4 8-8 5zM59 26l12-3 3 8-11 4zM32 44l7-7 8 8-6 4z" />
      </g>
      <path d="M6 43Q8 78 44 80Q82 81 85 43Z" fill="#439f89" />
      <path d="M10 46Q16 73 47 73Q78 72 83 46Z" fill="#86ceb4" />
      <path d="M7 44H84" stroke="#2b8069" strokeWidth="5" strokeLinecap="round" />
      <path d="M17 52q3 9 11 12" fill="none" stroke="#c8eada" strokeWidth="4" strokeLinecap="round" />
    </g>
  )
  return (
    <svg viewBox="0 0 94 94" width="82" height="82" aria-hidden="true">
      <circle cx="47" cy="47" r="45" fill={['#fff2d8', '#e1f5e9', '#eaeaff', '#ffebed'][i]} />
      <ellipse cx="48" cy="74" rx="32" ry="6" fill="#342624" opacity=".09" />
      {
        [
          <g key="toast" transform="rotate(-13 47 47)">
            <path
              d="M21 71V38Q4 22 28 15Q47 9 65 15Q88 24 72 39V71Q72 78 65 78H28Q21 78 21 71Z"
              fill="#b86228"
            />
            <path
              d="M22 68V34Q8 21 30 15Q45 10 63 16Q83 22 70 35V68Q70 72 64 72H27Q22 72 22 68Z"
              fill="#f0ac45"
              stroke="#da8234"
              strokeWidth="3"
            />
            <path
              d="M25 28Q26 20 42 20M27 62v4h10"
              fill="none"
              stroke="#ffda7d"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M25 51Q25 40 33 39Q38 20 56 25Q66 26 65 39Q78 57 59 62Q51 60 43 64Q23 68 25 51"
              fill="#f9ead5"
            />
            <path
              d="M25 47Q25 37 35 35Q38 19 55 23Q64 25 65 37Q77 55 59 59Q51 57 44 61Q24 65 25 47"
              fill="#fffdf6"
            />
            <circle cx="47" cy="43" r="12.5" fill="#f79514" />
            <circle cx="47" cy="41" r="11" fill="#ffc223" />
            <path
              d="M40 40q1-5 6-5"
              fill="none"
              stroke="#fff5a9"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path d="M37 55l3-2m16-25 3 2m3 17 2-2" stroke="#666c39" strokeWidth="2" />
          </g>,
          <g key="salad">{salad}</g>,
          <g key="salmon" transform="rotate(-14 47 47)">
            <ellipse cx="47" cy="49" rx="41" ry="32" fill="#bbb8e0" />
            <ellipse cx="47" cy="46" rx="41" ry="32" fill="#fff" />
            <ellipse cx="47" cy="46" rx="34" ry="25" fill="#efeef9" />
            <path d="M19 42Q16 28 25 30Q30 16 41 26Q49 19 54 29L42 47Z" fill="#4b9949" />
            <path d="M18 36q-5-13 10-6l10 14zM31 18q15 5 7 21z" fill="#86bc51" />
            <path d="M19 48Q12 60 35 64L69 59Q82 54 72 43L58 35Z" fill="#983f2b" />
            <path d="M19 46Q33 29 60 31L75 43Q80 52 64 54L33 58Q12 57 19 46Z" fill="#f68755" />
            <path
              d="M27 40l9 6 3 11M38 35l10 8 4 12M50 32l11 9 4 11"
              fill="none"
              stroke="#ffc6a3"
              strokeWidth="3"
            />
            <path d="M58 16A15 15 0 0 1 76 40Z" fill="#ffda4c" stroke="#f6b832" strokeWidth="2" />
            <path d="M66 27l5-6m-4 8 9 1" stroke="#fff8d2" strokeWidth="2" />
            <path d="M48 50q-3-11 4-9q6-7 10-1z" fill="#3c814d" />
          </g>,
          <g key="fruit">
            <path d="M52 31Q43 7 69 12Q66 29 52 31" fill="#62a343" />
            <path d="M47 33L40 15" stroke="#78452d" strokeWidth="5" strokeLinecap="round" />
            <path d="M44 30C18 16 8 44 23 67Q33 83 45 75Q62 85 72 57Q84 21 57 26Z" fill="#de5040" />
            <path d="M43 33C23 18 9 47 29 65Q42 73 56 56Q68 28 43 33" fill="#f46a58" />
            <path
              d="M26 45q-1-7 7-10"
              stroke="#ffba9e"
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="61" cy="69" r="10" fill="#5665a9" />
            <circle cx="76" cy="59" r="9" fill="#7786c4" />
            <path d="M58 66l5 4m0-4-5 4M73 57l5 4m0-4-5 4" stroke="#334575" strokeWidth="2" />
          </g>,
        ][i]
      }
    </svg>
  )
}
