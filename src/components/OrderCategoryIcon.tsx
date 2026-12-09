import {useId} from 'react'

/** Shared silhouettes: text labels remain outside the decorative SVG. */
export default function OrderCategoryIcon({category}:{category:string}) {
 const id=useId().replace(/:/g,'')
 const silver=`url(#${id}-silver)`
 const wine='#b51e35'
 const ink='#25252a'
 const common={fill:silver,stroke:ink,strokeWidth:1,strokeLinejoin:'round' as const}
 const details=(()=>{
  if(category==='Carnes')return <>
   <path {...common} d="M14 13C7 12 6 7 8 3c0 5 4 7 9 6h14c5 1 9-1 9-6 2 4 1 9-6 10l-2 8-1 14c-1 6-13 6-14 0l-1-14z"/>
   <path {...common} d="M16 16C11 11 5 13 2 17c4 5 9 5 14 1M32 16c5-5 11-3 14 1-4 5-9 5-14 1"/>
   <path fill={wine} d="M5 17c4-2 7-1 10 0-4 3-7 3-10 0m38 0c-4-2-7-1-10 0 4 3 7 3 10 0"/>
   <path fill={wine} d="M17 32c3-3 11-3 14 0l-1 5c-4 3-8 3-12 0z"/>
   <path fill={ink} d="m17 22 4 2-2 2zm14 0-4 2 2 2z"/><ellipse cx="21" cy="35" rx="1.5" ry="1" fill={ink}/><ellipse cx="27" cy="35" rx="1.5" ry="1" fill={ink}/>
  </>
  if(category==='Frango')return <>
   <path fill={wine} d="M33 10c-4-5-1-8 2-5 1-5 5-4 5 0 4-2 6 2 3 4l-2 3z"/>
   <path {...common} d="M31 17c1-7 5-10 9-7 3 2 3 6 1 9l-3 10c-3 9-15 11-22 6C8 34 5 28 5 22L1 16c6-1 10 2 12 5-2-6-4-7-8-8 5-3 11 1 13 7 5 4 10 2 13-3z"/>
   <path fill={wine} d="m41 15 7 3-6 2m-6 2c5-1 6 3 2 5-3-1-3-3-2-5"/>
   <path d="M18 24c4 8 10 8 15 2" fill="none" stroke="#71717a" strokeWidth="1.4" strokeLinecap="round"/>
   <circle cx="39" cy="14" r="1.2" fill={ink}/>
   <path d="m21 35-1 8m10-8 1 8m-14 1 3-1 3 1m5 0 3-1 3 1" fill="none" stroke={wine} strokeWidth="2" strokeLinecap="round"/>
  </>
  if(category==='Hot-Dog')return <g transform="rotate(-30 24 24)">
   <rect {...common} x="3" y="13" width="42" height="24" rx="12"/>
   <rect x="6" y="18" width="36" height="10" rx="5" fill={wine} stroke={ink} strokeWidth="1"/>
   <path d="M9 23c3-6 5 6 8 0s5 6 8 0 5 6 8 0 4 4 6 0" fill="none" stroke="#edb7be" strokeWidth="1.6" strokeLinecap="round"/>
   <path d="M8 31c10 3 22 3 32 0" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="1.3"/>
  </g>
  if(category==='Gourmet')return <>
   <path {...common} d="M11 27C0 27 0 12 11 12c1-9 12-11 17-5 8-4 16 2 15 10 5 6 0 12-7 11l-1 13H13z"/>
   <path d="m15 20 2 11m8-14v13m9-10-3 10" fill="none" stroke="#71717a" strokeWidth="1.5" strokeLinecap="round"/>
   <path d="m13 34 22-1v6l-22 1z" fill={wine}/>
   <path d="m14 41 20-1" stroke="#f4f4f5" strokeWidth="1.5"/>
  </>
  if(category==='Especial')return <>
   <path {...common} d="m24 3 6.4 13L45 18l-10.5 10.2L37 43l-13-7-13 7 2.5-14.8L3 18l14.6-2z"/>
   <path fill={wine} d="m24 12 4.2 8.5 9.4 1.4-6.8 6.6 1.6 9.3L24 33.4l-8.4 4.4 1.6-9.3-6.8-6.6 9.4-1.4z"/>
  </>
  if(category==='Combos')return <>
   <path {...common} d="m28 16 3 28h12l3-28z"/><path fill={wine} d="m30 21 2 21h9l2-21z"/>
   <path d="m36 16 3-11 7-2" fill="none" stroke="#e4e4e7" strokeWidth="2.5" strokeLinejoin="round"/>
   <rect {...common} x="26" y="13" width="22" height="4" rx="1"/>
   <path {...common} d="M2 29c0-16 25-16 25 0z"/>
   <path fill={wine} d="M2 32h26v4H2z"/><path d="m3 31 7 2 7-2 8 2" fill="none" stroke="#e4e4e7" strokeWidth="2"/>
   <rect {...common} x="2" y="37" width="26" height="7" rx="3"/>
   <path d="m10 24 1 1m6-2 1 1m5 2 1 1" stroke={ink} strokeWidth="1.5" strokeLinecap="round"/>
  </>
  if(category==='Bebidas')return <>
   <path {...common} d="m11 15 4 29h20l4-29z"/>
   <path fill={wine} d="m13 24 24-5-2 16-20 6z"/>
   <path d="m25 15 5-11 10-2" fill="none" stroke="#e4e4e7" strokeWidth="3" strokeLinejoin="round"/>
   <rect {...common} x="9" y="12" width="32" height="5" rx="1.5"/>
  </>
  return <path {...common} d="m24 5 6 12 13 2-9 9 2 14-12-7-12 7 2-14-9-9 13-2z"/>
 })()
 return <svg viewBox="0 0 48 48" width="27" height="27" aria-hidden="true" focusable="false"><defs><linearGradient id={`${id}-silver`} x1="0" y1="0" x2=".8" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#fff"/><stop offset=".5" stopColor="#e4e4e7"/><stop offset="1" stopColor="#9ca3af"/></linearGradient></defs>{details}</svg>
}
