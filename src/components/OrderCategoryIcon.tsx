import {ChefHat,Star,GlassWater,Beef,Sandwich} from 'lucide-react'
/** Categories remain text-labelled; the silhouettes are decorative. */
export default function OrderCategoryIcon({category}:{category:string}) {
 const props={size:25,'aria-hidden':true as const}
 if(category==='Carnes')return <svg viewBox="0 0 32 32" width="25" height="25" aria-hidden="true" fill="currentColor"><path d="M8 10C3 10 2 6 3 3c2 4 4 4 7 4h12c3 0 5 0 7-4 1 3 0 7-5 7l-2 5v7l-3 6h-6l-3-6v-7z"/><path d="M9 12 2 10l2 6 6 1zm14 0 7-2-2 6-6 1z"/><ellipse cx="16" cy="24" rx="5" ry="3" fill="var(--surface)"/><circle cx="14" cy="24" r="1"/><circle cx="18" cy="24" r="1"/></svg>
 if(category==='Frango')return <svg viewBox="0 0 32 32" width="25" height="25" aria-hidden="true" fill="currentColor"><path d="M23 8c-1-5 5-6 6-2l3 2-3 2c-1 3-1 4-2 7-1 5-5 7-10 7H9c-5-1-7-5-6-9L0 9l6 3c2-2 5-2 8 0 3 2 7 1 9-4zM11 23h3v6h-6v-2h3zm10 0h3v6h-6v-2h3z"/><circle cx="27" cy="7" r=".9" fill="var(--surface)"/></svg>
 if(category==='Gourmet')return <ChefHat {...props}/>
 if(category==='Especial')return <Star {...props}/>
 if(category==='Bebidas')return <GlassWater {...props}/>
 if(category==='Combos')return <span className="sc-category-combo"><Sandwich size={22} aria-hidden="true"/><GlassWater size={15} aria-hidden="true"/></span>
 if(category==='Hot-Dog')return <svg viewBox="0 0 32 32" width="25" height="25" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M6 21 21 6c5-5 10 0 5 5L11 26c-5 5-10 0-5-5z"/><path d="m8 22 14-14M6 17l9-9M17 26l9-9M11 20l1-4 4-1 1-4 4-1"/></svg>
 return <Beef {...props}/>
}
