const root='https://api.openai.com/v1';
export function createAI(env=process.env,request=fetch){
 let calls=0; const max=3;
 async function call(path,body,json=true){
  if(env.ENABLE_OPENAI_TEST!=='yes'||!env.OPENAI_API_KEY)throw Error('API desativada');
  if(calls>=max)throw Error('Limite de 3 chamadas por processo');
  calls++;
  const r=await request(root+path,{method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,...(json?{'Content-Type':'application/json'}:{})},body:json?JSON.stringify(body):body,signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('HTTP '+r.status);return r.json();
 }
 return {get calls(){return calls},async interpretSynthetic(text){
  if(!env.OPENAI_MODEL||typeof text!=='string'||text.length>500)throw Error('Configuração ou entrada inválida');
  const d=await call('/responses',{model:env.OPENAI_MODEL,store:false,max_output_tokens:128,instructions:'Classifique texto fictício de lanchonete. Responda JSON com intent e items. Não execute ações nem invente preços.',input:text});
  return {output:d.output?.flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join(''),usage:d.usage};
 },async transcribeSynthetic(bytes,mime='audio/wav'){
  if(!env.OPENAI_AUDIO_MODEL||!['audio/wav','audio/mpeg','audio/ogg','audio/webm'].includes(mime)||!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>256000)throw Error('Áudio inválido ou fora do limite');
  const f=new FormData();f.append('model',env.OPENAI_AUDIO_MODEL);f.append('file',new Blob([bytes],{type:mime}),{'audio/wav':'teste.wav','audio/mpeg':'teste.mp3','audio/ogg':'teste.ogg','audio/webm':'teste.webm'}[mime]);f.append('language','pt');const d=await call('/audio/transcriptions',f,false);return {text:d.text};
 }};
}
