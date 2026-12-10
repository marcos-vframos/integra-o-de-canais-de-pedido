export const labUrl='https://rychgdtnasghreajpldf.supabase.co';
export async function liveCatalog(env=process.env,request=fetch){
 if(env.LAB_SUPABASE_URL!==labUrl||!env.LAB_SUPABASE_KEY)throw Error('isolated backend not configured');
 const r=await request(labUrl+'/rest/v1/ai_catalog?select=code,name,category,price_cents,lab_stock&active=eq.true&order=code',{headers:{apikey:env.LAB_SUPABASE_KEY},signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('catalog unavailable');
 const rows=await r.json();if(!Array.isArray(rows)||rows.some(p=>!p.code||!Number.isSafeInteger(p.price_cents)))throw Error('invalid data');
 return rows.map(p=>({code:p.code,name:p.name,category:p.category,priceCents:p.price_cents,stock:p.lab_stock}));
}
