import {ArrowUpRight} from 'lucide-react'
import {BUSINESS_INFO, VERIFIED_RATINGS} from '@/data/loyolasData'
import {useLandingContent} from '@/context/LandingContentContext'
import {evidenceCopy} from '@/lib/commercePresentation'
export default function Reviews(){
 const {content}=useLandingContent()
 const items=content.reviewsItems?.length?content.reviewsItems:VERIFIED_RATINGS
 return <section id="avaliacoes" aria-labelledby="avaliacoes-heading" className="w-full border-b border-white/10 bg-[var(--landing-bg-secondary)] py-16 text-white">
  <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
   <h2 id="avaliacoes-heading" className="text-3xl font-bold">{evidenceCopy(content.reviewsHeading||'Avaliações dos clientes','Avaliações dos clientes')}</h2>
   <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-300">Consulte as notas e os comentários atuais diretamente nas plataformas. Sua opinião também ajuda a melhorar nosso atendimento.</p>
   <div className="mt-8 grid gap-4 md:grid-cols-3">
    {items.map(item=><a key={item.platform} href={item.link} target="_blank" rel="noopener noreferrer" className="rounded-2xl border border-white/15 bg-[var(--landing-bg-card)] p-6 hover:border-white/40">
     <h3 className="text-xl font-semibold">{item.platform}</h3><p className="my-4 text-sm leading-relaxed text-zinc-300">Veja avaliações e relatos publicados pelos clientes.</p><span className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold">Consultar na plataforma<ArrowUpRight size={18}/></span>
    </a>)}
    <a href={BUSINESS_INFO.googleReviewUrl} target="_blank" rel="noopener noreferrer" className="rounded-2xl border border-white/15 bg-[var(--landing-bg-card)] p-6"><h3 className="text-xl font-semibold">Conte sua experiência</h3><p className="my-4 text-sm leading-relaxed text-zinc-300">Toda opinião é bem-vinda. Para publicar no Google, entre na sua conta por lá.</p><span className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold">Avaliar no Google<ArrowUpRight size={18}/></span></a>
   </div>
  </div>
 </section>
}
