import {evidenceCopy} from '@/lib/commercePresentation'
import pb from '@/lib/pocketbase/client'
import type {MenuItem} from '@/types/loyolas'
import {fmtBRL} from '@/lib/seeds'
import ProductImage from '@/components/ProductImage'
import {productFallbackImage} from '@/lib/productPresentation'
import {approvedLandingImages} from '@/lib/approvedLandingImages'
import React, { useState, useEffect } from 'react'

import { ArrowRight, Star, Sparkles, ChevronDown } from 'lucide-react'

// Conjunto de imagens para o crossfade suave em loop contínuo
const HERO_SLIDES = [
  {
    image: 'https://img.usecurling.com/p/800/850?q=juicy+cheeseburger+bacon',
    title: 'X-Tudo Especial',
    price: 'R$ 26,00',
    tag: 'Destaque da Casa',
    subtitle: 'Hambúrguer bovino, bacon crocante, presunto, queijo derretido, ovo e milho',
  },
  {
    image: 'https://img.usecurling.com/p/800/850?q=gourmet+burger+bacon',
    title: 'X-Contra-Filé Tudo',
    price: 'R$ 32,00',
    tag: 'Mais Pedido',
    subtitle: 'Contra-filé fatiado na chapa, queijo, calabresa, bacon crocante e molho especial',
  },
  {
    image: 'https://img.usecurling.com/p/800/850?q=hot+dog+gourmet',
    title: 'Dogão Prensado Especial',
    price: 'R$ 18,00',
    tag: 'Tradição da Praça',
    subtitle: '2 salsichas, purê artesanal da casa, batata palha e queijo derretido',
  },
  {
    image: 'https://img.usecurling.com/p/800/850?q=cheeseburger+melted+cheese',
    title: 'X-Bacon Supremo',
    price: 'R$ 24,00',
    tag: 'Sabor Incomparável',
    subtitle: 'Fartura de bacon artesanal chapeado na hora com queijo cremoso',
  },
]

// Textos alternados do Hero que trocam automaticamente com animação suave
const HERO_HEADLINES = [
  {
    prefix: 'O autêntico podrão',
    highlight: 'de Pindamonhangaba.',
    description:
      'A fartura e a essência do autêntico lanche de carrinho brasileiro. Saboroso, feito com carinho e acompanhado dos nossos molhos exclusivos para degustação no local — uma experiência única que virou referência em Pindamonhangaba.',
    badge: 'Melhor Hamburgueria de Pindamonhangaba',
  },
  {
    prefix: 'Fartura na chapa,',
    highlight: 'sabor inesquecível.',
    description:
      'Ingredientes selecionados todos os dias, carnes generosas no ponto ideal e aquele pão tostado quentinho na manteiga que só quem conhece sabe o valor.',
    badge: 'Mais de 18 anos de história e tradição',
  },
  {
    prefix: 'Molhos artesanais',
    highlight: 'e capricho de verdade.',
    description:
      'Da maionese temperada da casa até o clássico podrão prensado: cada pedido é montado na hora com dedicação e aquele respeito incondicional a cada mordida.',
    badge: 'Nota máxima 5,0 no Google e Facebook',
  },
  {
    prefix: 'Do nosso balcão',
    highlight: 'direto para você.',
    description:
      'Ponto acolhedor no Araretama para comer com a família e amigos, ou delivery rápido e seguro entregue quentinho onde você estiver.',
    badge: 'Entrega rápida em Pindamonhangaba',
  },
]

import { useLandingContent } from '@/context/LandingContentContext'

export default function Hero() {
  const { content } = useLandingContent()
  const headlines = content.headlines?.length > 0 ? content.headlines : HERO_HEADLINES
  const [catalog,setCatalog]=useState<MenuItem[]>([])
  const [paused,setPaused]=useState(false)
  useEffect(()=>{let active=true;pb.collection('menu').getFullList<MenuItem>({filter:'active = true'}).then(items=>{if(active)setCatalog(items)}).catch(()=>{});return()=>{active=false}},[])
  const legacyCodes:Record<string,string>={'X-Tudo Especial':'c-xtudo','X-Contra-Filé Tudo':'c-xcontrafiletudo','Dogão Prensado Especial':'h-xhotdogtudo','X-Bacon Supremo':'c-xbacon'}
  const slides = approvedLandingImages(content.heroSlides?.length > 0 ? content.heroSlides : HERO_SLIDES).map(slide=>{
    const knownImage=/img.usecurling.com|^\/images\/catalog\//.test(slide.image)
    const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/gi,'').toLowerCase()
    const exact=knownImage?catalog.find(item=>normalize(item.name)===normalize(slide.title)):undefined
    const legacy=knownImage && !!legacyCodes[slide.title]
    const product=exact||(legacy?catalog.find(item=>item.code===legacyCodes[slide.title]):undefined)
    return {...slide, product, title:product?.name||(legacy?'Do nosso cardápio':slide.title), price:product?fmtBRL(product.price):(legacy?'Confira no cardápio':slide.price), subtitle:legacy?'Imagem ilustrativa · confira os ingredientes ao pedir':slide.subtitle}
  })
  const chips =
    content.heroSubtitleChips?.length > 0
      ? content.heroSubtitleChips
      : [
          'Eleito melhor hamburgueria de Pindamonhangaba',
          'Pão tostado na hora',
          'Molho artesanal da casa',
        ]

  const [slideIndex, setSlideIndex] = useState(0)
  const [headlineIndex, setHeadlineIndex] = useState(0)
  const [fadeState, setFadeState] = useState<'in' | 'out'>('in')

  // Alterna o slide de imagens com crossfade contínuo a cada 4.5s
  useEffect(() => {
    if (slides.length === 0 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const slideInterval = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % slides.length)
    }, 4500)

    return () => clearInterval(slideInterval)
  }, [slides.length, paused])

  const safeHeadlineIndex = headlineIndex < headlines.length ? headlineIndex : 0
  const currentHeadline = headlines[safeHeadlineIndex] || HERO_HEADLINES[0]
  const traditionBadge = content.traditionBadge || 'TRADIÇÃO & ESSÊNCIA'

  return (
    <section
      id="inicio"
      className="relative min-h-[78vh] w-full text-white flex items-center justify-center pt-28 pb-10 lg:pt-28 lg:pb-12 overflow-hidden"
      aria-label="Apresentação principal"
      style={{ backgroundColor: 'var(--landing-bg-primary, #07140B)' }}
    >
      {/* Efeito luminoso opcional, desligado por padrão e controlado pelo ADM. */}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full relative z-10 py-8 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Lado Esquerdo: Textos alternados */}
          <div className="lg:col-span-7 flex flex-col items-start space-y-6 sm:space-y-7">
            {/* Tag solicitada no item 3: TRADIÇÃO & ESSÊNCIA */}
            <div className="flex items-center gap-3 text-xs tracking-[0.22em] uppercase font-semibold text-[#C4C4C4]">
              <span className="w-8 h-px bg-[var(--landing-vinho)]" />
              <span className="text-[#E2E8F0] tracking-[0.24em]">{traditionBadge}</span>
              <span className="w-2 h-2 rounded-full bg-[var(--landing-vinho)]/80 animate-pulse" />
            </div>

            {/* Headline com troca automática e transição fluida */}
            <div className="min-h-[170px] sm:min-h-[190px] lg:min-h-[210px] flex flex-col justify-center">
              <div
                className={`transition-all duration-500 ease-out transform ${
                  fadeState === 'in'
                    ? 'opacity-100 translate-y-0 filter blur-0'
                    : 'opacity-0 -translate-y-2 filter blur-[2px]'
                }`}
              >
                <h1 className="font-heading font-extrabold text-3xl sm:text-5xl lg:text-6xl tracking-tight leading-[1.08] text-white">
                  {currentHeadline.prefix} <br />
                  <span className="text-[#E2E8F0] font-bold">
                    {currentHeadline.highlight}
                  </span>
                </h1>

                <p className="mt-4 sm:mt-5 text-sm sm:text-base lg:text-lg text-[#C4C4C4] max-w-xl leading-relaxed font-normal">
                  {currentHeadline.description}
                </p>
              </div>
            </div>

            {/* Indicadores de frases alternadas */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {headlines.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setHeadlineIndex(i)}
                  aria-pressed={safeHeadlineIndex===i}
                  aria-label={`Ver mensagem ${i + 1}`}
                  className="flex w-11 items-center justify-center rounded-lg hover:bg-white/10"
                ><span className={'h-1.5 rounded-full '+(safeHeadlineIndex===i?'w-8 bg-white':'w-2 bg-white/30')}/></button>
              ))}
              <span className="ml-2 text-[11px] uppercase tracking-wider text-[#C4C4C4]/70 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#E2E8F0]" />
                {evidenceCopy(currentHeadline?.badge||'','Preparado na hora no Araretama')}
              </span>
            </div>

            {/* Selos de destaque */}
            <div className="text-xs text-[#C4C4C4]/90 flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
              {chips.map((chip, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span className="text-white/30">•</span>}
                  <span className={idx === 0 ? 'text-white font-medium' : ''}>{evidenceCopy(chip,'Lanches preparados no Araretama')}</span>
                </React.Fragment>
              ))}
            </div>

            {/* Botões de Ação */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2 w-full sm:w-auto">
              <a
                href="#cardapio"
                onClick={(event) => {
                  event.preventDefault()
                  document.getElementById('cardapio')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
                className="inline-flex items-center justify-center gap-2.5 bg-[var(--landing-vinho)] hover:bg-[var(--landing-vinho-hover)] text-white font-heading font-medium text-sm tracking-wide uppercase px-7 py-3.5 rounded-md transition-all duration-200 shadow-none hover:scale-[1.02] active:scale-[0.99]"
              >
                <span>Fazer Pedido</span>
                <ArrowRight className="w-4 h-4 text-white/90" />
              </a>

            </div>

            <p className="pt-4 border-t border-white/10 text-sm text-zinc-300">Retirada no Araretama · Entrega nos endereços atendidos</p>
          </div>

          {/* Lado Direito: Carrossel com CROSSFADE suave entre imagens em loop */}
          <div className="lg:col-span-5 relative">
            <div className="relative rounded-xl overflow-hidden border border-white/[0.12] bg-[#0E1B11] shadow-2xl h-[380px] sm:h-[460px] lg:h-[500px]">
              {slides.map((slide, idx) => {
                const isActive = slideIndex === idx
                return (
                  <div
                    key={idx}
                    aria-hidden={!isActive}
                    className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                      isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                    }`}
                  >
                    {slide.product ? <ProductImage item={slide.product} fallback={productFallbackImage(slide.product)} presentation="cover"/> : <img
                      src={slide.image}
                      alt={slide.title}
                      className={`w-full h-full ${(typeof slide.image==='string' && slide.image.startsWith('/images/catalog/'))?'object-contain p-5':'object-cover'} object-center filter contrast-[1.05] transition-transform duration-[6000ms] ease-out ${
                        isActive ? 'scale-105' : 'scale-100'
                      }`}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                    />}

                    {/* Gradiente escuro para legibilidade */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A150D]/95 via-[#0A150D]/40 to-transparent" />

                    {/* Card de informações sobreposto */}
                    <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="editorial-tag text-emerald-400 font-bold bg-[#0A150D]/80 px-2.5 py-1 rounded border border-white/10">
                          {evidenceCopy(slide.tag,'Destaque do cardápio')}
                        </span>
                        <div className="text-right">
                          <span className="text-[10px] uppercase tracking-wider text-[#C4C4C4] block">
                            no cardápio
                          </span>
                          <span className="font-heading font-extrabold text-[#F3F4F6] text-lg sm:text-xl tabular-nums">
                            {slide.price}
                          </span>
                        </div>
                      </div>

                      <div>
                        <h3 className="font-heading font-bold text-white text-lg sm:text-xl">
                          {slide.title}
                        </h3>
                        <p className="text-xs text-[#C4C4C4] line-clamp-1 mt-0.5">
                          {slide.subtitle}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}

              <button type="button" aria-label={paused?'Retomar carrossel de fotos':'Pausar carrossel de fotos'} aria-pressed={paused} onClick={()=>setPaused(p=>!p)} className="absolute bottom-36 right-4 z-20 rounded-lg border border-white/25 bg-black/80 px-3 text-xs text-white">{paused?'Retomar fotos':'Pausar fotos'}</button>
              {/* Botões seletores de imagem na parte superior */}
              <div className="absolute top-4 right-4 z-20 flex items-center gap-1.5 bg-[#0A150D]/70 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSlideIndex(i)}
                    aria-label={`Ver foto ${i + 1}`}
                    aria-pressed={slideIndex===i}
                    className="flex w-11 items-center justify-center rounded-lg hover:bg-white/10"
                  ><span className={'h-2 rounded-full '+(slideIndex===i?'w-5 bg-white':'w-2 bg-white/40')}/></button>
                ))}
              </div>
            </div>

            {/* Dica de rolagem sutil no Hero */}
            <div className="hidden lg:flex items-center justify-center gap-2 mt-4 text-[11px] uppercase tracking-widest text-[#C4C4C4]/50">
              <span>Conheça o cardápio abaixo</span>
              <ChevronDown className="w-3.5 h-3.5 animate-bounce" />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

