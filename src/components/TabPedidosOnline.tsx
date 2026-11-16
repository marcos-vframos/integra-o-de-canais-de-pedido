import {courierDispatchText,courierShareUrl} from '@/lib/courierSharing'
import {Calendar as DateCalendar} from '@/components/ui/calendar'
import type {DateRange} from 'react-day-picker'
import {ptBR} from 'date-fns/locale'
import {businessDay,groupOrdersByDay} from '@/lib/orderHistory'
import {customerOrderStatus} from '@/lib/customerPortal'
import React, { useState, useEffect } from 'react'
import {
  Pencil,
  Inbox,
  CalendarDays,
  ChevronDown,
  CheckCircle2,
  Clock,
  Printer,
  MessageCircle,
  XCircle,
  Bike,
  Store,
  MapPin,
  Search,
  AlertTriangle,
  UserCheck,
} from 'lucide-react'
import type { OrderRecord } from '@/types/loyolas'
import { fmtBRL, padTicket } from '@/lib/seeds'
import pb from '@/lib/pocketbase/client'
import { toast } from '@/hooks/use-toast'

export interface MotoboySimple {
  id: string
  name: string
  whatsappPhone?: string
  whatsappDispatch?: boolean
  phone?: string
  plate?: string
  active?: boolean
}

interface TabPedidosOnlineProps {
  dispatchOrder?: OrderRecord
  orders: OrderRecord[]
  onPrintOrderTicket: (order: OrderRecord) => void
  onOrderUpdated?: (confirmedOrder?: OrderRecord) => void
}

type OnlineFilterStatus = 'todos' | 'pendente' | 'aceito' | 'em preparo' | 'enviado' | 'pronto' | 'concluído' | 'recusado'

export const TabPedidosOnline: React.FC<TabPedidosOnlineProps> = ({
  orders,
  dispatchOrder,
  onPrintOrderTicket,
  onOrderUpdated,
}) => {
  const [dispatchShare,setDispatchShare]=useState<{order:OrderRecord;courier:MotoboySimple}|null>(null)
  const [editingStatus,setEditingStatus]=useState('')
  const [statusDraft,setStatusDraft]=useState('aceito')
  const [filterStatus, setFilterStatus] = useState<OnlineFilterStatus>('todos')
  const [searchQuery, setSearchQuery] = useState('')
  const [calendarOpen,setCalendarOpen]=useState(false)
  const [range,setRange]=useState<DateRange|undefined>()
  const localKey=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
  const [rejectModalOrder, setRejectModalOrder] = useState<OrderRecord | null>(null)
  const [isProcessing, setIsProcessing] = useState<string | null>(null)
  const [motoboyModalOrder, setMotoboyModalOrder] = useState<OrderRecord | null>(null)
  const [assignmentOnly, setAssignmentOnly] = useState(false)
  const [motoboys, setMotoboys] = useState<MotoboySimple[]>([])
  const [selectedMotoboyId, setSelectedMotoboyId] = useState<string>('')

  // Carregar motoboys ativos para despacho
  const loadActiveMotoboys = async () => {
    try {
      const list = await pb.collection('motoboys').getFullList<MotoboySimple>({
        filter: 'active = true',
        sort: 'name',
      })
      setMotoboys(list)
    } catch (e) {
      console.warn('Erro ao carregar motoboys ativos:', e)
    }
  }

  useEffect(() => {
    loadActiveMotoboys()
  }, [])

  // Apenas pedidos online
  const onlineOrders = orders.filter((o) => o.origin === 'online' || o.deliveryType === 'entrega')

  // Filtragem
  const filteredOrders = onlineOrders.filter((order) => {
    const s = customerOrderStatus(order)
    const matchesStatus =
      filterStatus === 'todos'
        ? true
        : filterStatus === 'pendente'
          ? s === 'pendente'
          : filterStatus === 'em preparo' ? s === 'em preparo' : filterStatus === 'enviado' ? s === 'enviado' : filterStatus === 'aceito'
            ? s === 'aceito'
            : filterStatus === 'pronto'
              ? s === 'pronto'
              : filterStatus === 'concluído'
                ? s === 'concluído' || s === 'concluido' || s === 'finalizado'
                : filterStatus === 'recusado'
                  ? s === 'recusado'
                  : true

    const q = searchQuery.toLowerCase().trim()
    const matchesSearch =
      !q ||
      String(order.ticketNumber).includes(q) ||
      (order.customerName || '').toLowerCase().includes(q) ||
      (order.customerPhone || '').includes(q) ||
      (order.customerAddress || '').toLowerCase().includes(q) ||
      (order.items || []).some((it) => it.name.toLowerCase().includes(q))

    const day=businessDay(order.created)
    const matchesDate=!range?.from || (!!day && day>=localKey(range.from) && day<=localKey(range.to||range.from))
    return matchesStatus && matchesSearch && matchesDate
  })

  // Atualizar status do pedido com suporte a atribuição de motoboy
  const handleUpdateStatus = async (
    orderId: string,
    newStatus: string,
    extraFields?: { motoboyId?: string; motoboyName?: string },
  ) => {
    setIsProcessing(orderId)
    try {
      const payload: Record<string, any> = { status: newStatus, ...extraFields }
      const confirmed = await pb.collection('orders').update<OrderRecord>(orderId, payload)
      onOrderUpdated?.(confirmed)
      toast({
        title: 'Status atualizado',
        description: `Pedido #${padTicket(
          orders.find((o) => o.id === orderId)?.ticketNumber || 0,
        )} alterado para "${newStatus}".`,
      })
      return confirmed
    } catch (err: any) {
      console.error('Erro ao atualizar status do pedido:', err)
      toast({
        title: 'Erro ao atualizar status',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
      return false
    } finally {
      setIsProcessing(null)
    }
  }

  // Disparar ação de marcar como pronto
  const handleTriggerPronto = (order: OrderRecord) => {
    if (order.deliveryType === 'entrega') {
      // Exibir modal seletor de motoboy
      setAssignmentOnly(false)
      setSelectedMotoboyId(order.motoboyId || motoboys[0]?.id || '')
      setMotoboyModalOrder(order)
      void loadActiveMotoboys()
    } else {
      // Retirada no balcão: pronto direto
      handleUpdateStatus(order.id, 'pronto')
    }
  }

  const openAssignment = (order: OrderRecord) => {
    setAssignmentOnly(true)
    setSelectedMotoboyId(order.motoboyId || '')
    setMotoboyModalOrder(order)
    void loadActiveMotoboys()
  }
  useEffect(()=>{
    if(!dispatchOrder||dispatchOrder.deliveryType!=='entrega')return
    if(dispatchOrder.motoboyId||['concluído','concluido','finalizado','entregue'].includes(dispatchOrder.status||''))openAssignment(dispatchOrder)
    else handleTriggerPronto(dispatchOrder)
  },[dispatchOrder?.id])
  const saveAssignment = async (motoboyId: string | null) => {
    if (!motoboyModalOrder) return
    setIsProcessing(motoboyModalOrder.id)
    try {
      const confirmed = await pb.send<OrderRecord>('/backend/v1/orders/assign-courier', {
        body: {
          orderId: motoboyModalOrder.id,
          motoboyId,
          expectedMotoboyId: motoboyModalOrder.motoboyId || null,
        },
      })
      toast({
        title: motoboyId ? 'Motoboy atualizado' : 'Motoboy removido',
        description:
          'Vínculo salvo e registrado no histórico. O valor do pedido e o estoque foram preservados.',
      })
      setMotoboyModalOrder(null)
      onOrderUpdated?.(confirmed)
    } catch (error: any) {
      toast({
        title: 'Não foi possível alterar o motoboy',
        description: error.message,
        variant: 'destructive',
      })
    } finally {
      setIsProcessing(null)
    }
  }
  const handleConfirmMotoboyDispatch = async () => {
    if (!motoboyModalOrder) return
    if (assignmentOnly) {
      await saveAssignment(selectedMotoboyId || null)
      return
    }
    const mb = motoboys.find((m) => m.id === selectedMotoboyId)
    if (!mb) {
      toast({ title: 'Selecione um motoboy ativo para contabilizar o despacho.', variant: 'destructive' })
      return
    }
    const saved = await handleUpdateStatus(motoboyModalOrder.id, 'pronto', {
      motoboyId: mb?.id || '',
      motoboyName: mb?.name || '',
    })
    if (saved) {setDispatchShare({order:saved,courier:mb});setMotoboyModalOrder(null)}
  }

  // Recusar pedido com estorno de estoque
  const handleConfirmReject = async () => {
    if (!rejectModalOrder) return
    const orderId = rejectModalOrder.id
    setIsProcessing(orderId)

    try {
      const res = await pb.send<{
        success: boolean
        orderId: string
        status: string
        restoredItems: Array<{ name: string; restoredQty: number }>
      }>('/backend/v1/orders/reject', {
        method: 'POST',
        body: { orderId },
      })

      const restoredCount = res?.restoredItems?.length || 0
      toast({
        title: `Pedido #${padTicket(rejectModalOrder.ticketNumber)} recusado`,
        description:
          restoredCount > 0
            ? `Pedido cancelado e ${restoredCount} ingrediente(s) estornados ao estoque.`
            : 'Pedido marcado como recusado.',
      })

      setRejectModalOrder(null)
      if (onOrderUpdated) onOrderUpdated()
    } catch (err: any) {
      console.error('Erro ao recusar pedido:', err)
      toast({
        title: 'Erro ao recusar pedido',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setIsProcessing(null)
    }
  }

  // Gera link WhatsApp
  const makeWhatsAppLink = (order: OrderRecord) => {
    const rawPhone = (order.customerPhone || '').replace(/\D/g, '')
    if (!rawPhone) return '#'
    const phoneWithCountry = rawPhone.length <= 11 ? `55${rawPhone}` : rawPhone

    const phase=customerOrderStatus(order)
    const statusText=phase==='aceito'?'foi aceito!':phase==='em preparo'?'está em preparo!':phase==='enviado'?'saiu para entrega!':phase==='pronto'?(order.deliveryType==='entrega'?'está pronto, aguardando o entregador!':'está pronto para retirada no balcão!'):phase==='concluído'?'foi concluído com sucesso. Bom apetite!':phase==='recusado'?'não pôde ser aceito no momento.':'foi recebido e está sendo analisado!'

    const msg = `Olá, ${order.customerName || 'cliente'}! Seu pedido #${padTicket(
      order.ticketNumber,
    )} no Loyola's Lanches ${statusText}`

    return `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(msg)}`
  }

  const getStatusBadge = (status?: string) => {
    const s = (status || 'pendente').toLowerCase()
    if (s === 'pendente') {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
          <Clock size={12} />
          Pendente
        </span>
      )
    }
    if (s === 'aceito') {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30 flex items-center gap-1">
          <CheckCircle2 size={12} />
          Aceito
        </span>
      )
    }
    if(s==='em preparo'||s==='enviado')return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">{s==='enviado'?'Enviado':'Em preparo'}</span>
    if (s === 'pronto') {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30 flex items-center gap-1">
          <CheckCircle2 size={12} />
          Pronto
        </span>
      )
    }
    if (s === 'concluído' || s === 'concluido' || s === 'finalizado') {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
          <CheckCircle2 size={12} />
          Concluído
        </span>
      )
    }
    if (s === 'recusado') {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/15 text-red-300 border border-red-500/30 flex items-center gap-1">
          <XCircle size={12} />
          Recusado
        </span>
      )
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#27272a] text-[var(--silver)] border border-[#3f3f46]">
        {status}
      </span>
    )
  }

  const pendingCount = onlineOrders.filter((o) => customerOrderStatus(o) === 'pendente').length

  return (
    <div className={dispatchOrder?'contents':'space-y-4'}>
      {!dispatchOrder&&<>
      {/* Header com resumo e filtros */}
      <div className="sc-card p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[var(--red)]/15 text-[var(--red)] border border-[var(--red)]/30 flex items-center justify-center">
              <Inbox size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Pedidos Online e Entregas
                {pendingCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[var(--red)] text-white text-xs font-bold animate-pulse">
                    {pendingCount} pendente{pendingCount === 1 ? '' : 's'}
                  </span>
                )}
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Pedidos da loja online e entregas registradas no balcão
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/loja"
              target="_blank"
              rel="noopener noreferrer"
              className="sc-btn-ghost text-xs py-1.5 px-3 flex items-center gap-1.5"
              title="Abrir página pública da loja"
            >
              <Store size={13} />
              <span>Ver Loja do Cliente</span>
            </a>
            <button type="button" aria-label="Filtrar pedidos por calendário" aria-expanded={calendarOpen} className="sc-btn-ghost" onClick={()=>setCalendarOpen(v=>!v)}><CalendarDays size={17}/></button>
          </div>
        </div>

        {calendarOpen&&<section className="mt-3 rounded-xl border border-[var(--line)] p-3 flex flex-wrap gap-4 items-start" aria-label="Calendário dos pedidos">
          <DateCalendar mode="range" locale={ptBR} selected={range} onSelect={setRange} captionLayout="dropdown" startMonth={new Date(2020,0)} endMonth={new Date()} disabled={{after:new Date()}} className="bg-transparent"/>
          <div className="space-y-3 text-xs"><p>Selecione um dia ou clique em duas datas para selecionar um período.</p><p aria-live="polite">{range?.from?`${range.from.toLocaleDateString('pt-BR')}${range.to?' até '+range.to.toLocaleDateString('pt-BR'):''}`:'Todos os dias'} · {filteredOrders.length} pedido(s)</p><button type="button" className="sc-btn-small" onClick={()=>setRange(undefined)}>Limpar período</button></div>
        </section>}
        {/* Barra de Busca e Filtro de Status */}
        <div className="pt-3 flex flex-col md:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
            />
            <input
              type="text"
              placeholder="Buscar por comanda, nome do cliente, telefone ou item..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] text-xs text-white placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--red)] transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0 no-scrollbar">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'pendente', label: 'Pendentes' },
                { id: 'aceito', label: 'Aceitos' },
                { id: 'em preparo', label: 'Em preparo' },
                { id: 'enviado', label: 'Enviados' },
                { id: 'pronto', label: 'Prontos' },
                { id: 'concluído', label: 'Concluídos' },
                { id: 'recusado', label: 'Recusados' },
              ] as const
            ).map((f) => {
              const active = filterStatus === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterStatus(f.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-[var(--red)] text-white shadow-sm'
                      : 'bg-[var(--surface-2)] text-[var(--silver)] border border-[var(--line)] hover:text-white'
                  }`}
                >
                  {f.label}
                  {f.id === 'pendente' && pendingCount > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-white/20 text-white text-[10px]">
                      {pendingCount}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Lista de Pedidos */}
      {filteredOrders.length === 0 ? (
        <div className="sc-card p-12 text-center text-[var(--muted)]">
          <Inbox size={36} className="mx-auto mb-2 opacity-40 text-[var(--silver)]" />
          <p className="text-sm font-semibold text-[var(--silver)]">
            Nenhum pedido online encontrado.
          </p>
          <p className="text-xs mt-1">
            {searchQuery || filterStatus !== 'todos'
              ? 'Tente remover os filtros ou buscar por outro termo.'
              : 'Compartilhe o link da loja (/loja) com os clientes para começar a receber pedidos.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {groupOrdersByDay(filteredOrders).map(group=><details key={group.day + (range?.from?.getTime()||'')} open={range?.from ? true : undefined} className="rounded-xl border border-[var(--line)] bg-[var(--surface)]"><summary className="cursor-pointer p-4 flex flex-wrap items-center gap-2 text-sm font-bold"><ChevronDown size={15}/><span>{group.day==='sem-data'?'Sem data':group.day.split('-').reverse().join('/')}</span><span className="text-xs text-[var(--muted)]">{group.orders.length} pedido(s)</span><span className="ml-auto sc-tabular">{fmtBRL(group.orders.filter(o=>!['recusado','cancelado'].includes(o.status||'')).reduce((n,o)=>n+o.total,0))}</span></summary><div className="space-y-3 p-2 sm:p-3 pt-0">{group.orders.map((order) => {
            const rawStatus = (order.status || 'pendente').toLowerCase()
            const currentStatus = ['pedido aberto','pending'].includes(rawStatus)?'pendente':rawStatus
            const isPendente = currentStatus === 'pendente'
            const isAceito = currentStatus === 'aceito'
            const isPreparo = currentStatus === 'em preparo'
            const isPronto = currentStatus === 'pronto'
            const isConcluido =
              currentStatus === 'concluído' ||
              currentStatus === 'concluido' ||
              currentStatus === 'finalizado'
            const isRecusado = currentStatus === 'recusado'
            const isDelivery = order.deliveryType === 'entrega'

            return (
              <div
                key={order.id}
                className={`sc-card p-4 transition-all border ${
                  isPendente
                    ? 'border-amber-500/40 bg-[#161410]'
                    : isAceito
                      ? 'border-blue-500/30'
                      : isPronto
                        ? 'border-purple-500/30'
                        : isConcluido
                          ? 'border-emerald-500/20 opacity-90'
                          : isRecusado
                            ? 'border-red-500/20 opacity-60'
                            : 'border-[var(--line)]'
                }`}
              >
                {/* Cabeçalho do Card */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--line)]/60">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-lg font-black text-white px-2.5 py-0.5 rounded bg-[#1c1c21] border border-[var(--line)]">
                      #{padTicket(order.ticketNumber)}
                    </span>
                    <div>
                      <div className="font-bold text-sm text-white flex items-center gap-2">
                        <span>{order.customerName || 'Cliente Anônimo'}</span>
                        <span className="text-xs font-normal text-[var(--muted)]">
                          {order.created
                            ? new Date(order.created).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : ''}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--muted)] flex items-center gap-2 mt-0.5">
                        <span className="flex items-center gap-1 text-[var(--silver)]">
                          {isDelivery ? (
                            <>
                              <Bike size={12} className="text-amber-400" />
                              <b>Entrega (Delivery)</b>
                            </>
                          ) : (
                            <>
                              <Store size={12} className="text-blue-400" />
                              <b>Retirada no Balcão</b>
                            </>
                          )}
                        </span>
                        <span>•</span>
                        <span>
                          Pagamento: <b>{order.payment}</b>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-center">
                    {getStatusBadge(customerOrderStatus(order))}

                    {order.customerPhone && (
                      <a
                        href={makeWhatsAppLink(order)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        title="Enviar mensagem manual via WhatsApp"
                      >
                        <MessageCircle size={13} />
                        <span className="hidden sm:inline">WhatsApp</span>
                      </a>
                    )}

                    {isDelivery && !isRecusado && (
                      <button
                        type="button"
                        onClick={() => openAssignment(order)}
                        disabled={isProcessing === order.id}
                        className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] text-amber-300 hover:border-amber-500"
                        title="Clique para remover ou substituir o motoboy"
                        aria-label={
                          order.motoboyName
                            ? 'Alterar motoboy ' +
                              order.motoboyName +
                              ' da comanda ' +
                              padTicket(order.ticketNumber)
                            : 'Definir motoboy da comanda ' + padTicket(order.ticketNumber)
                        }
                      >
                        <Bike size={11} />
                        <b>{order.motoboyName || 'Definir motoboy'}</b>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onPrintOrderTicket(order)}
                      className="sc-icon-btn p-1.5 rounded-lg border border-[var(--line)]"
                      title="Imprimir comanda térmica 80mm"
                      aria-label="Imprimir comanda térmica 80mm"
                    >
                      <Printer size={14} />
                    </button>
                  </div>
                </div>

                {/* Endereço de Entrega (se for delivery) */}
                {isDelivery && order.customerAddress && (
                  <div className="my-2.5 p-2 rounded-lg bg-[#1f1a14] border border-amber-500/20 text-xs text-amber-200 flex items-start gap-2">
                    <MapPin size={14} className="text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-amber-300">Endereço de Entrega: </span>
                      <span>{order.customerAddress}</span>
                    </div>
                  </div>
                )}

                {/* Itens do Pedido */}
                <div className="py-2.5 space-y-1.5">
                  {(order.items || []).map((it, idx) => (
                    <div
                      key={idx}
                      className="text-xs text-[var(--silver)] flex flex-col py-1 border-b border-[var(--line)]/30 last:border-b-0"
                    >
                      <div className="flex items-center justify-between font-medium">
                        <span className="text-white">
                          <b className="font-mono text-[var(--red)]">{it.qty}x</b> {it.name}
                        </span>
                        <span className="font-mono text-white">
                          {fmtBRL((it.price || 0) * (it.qty || 1))}
                        </span>
                      </div>

                      {it.notes && <p className="whitespace-pre-wrap break-words pl-4 text-xs text-amber-200">Observações: {it.notes}</p>}
                      {it.breadChoice && (
                        <div className="text-[11px] text-zinc-300 pl-4 mt-0.5">
                          Pão: {it.breadChoice === 'frances' ? 'Francês' : 'de Hambúrguer'}
                          {Number(it.breadSurcharge) > 0
                            ? ` (+ ${fmtBRL(it.breadSurcharge)} por lanche)`
                            : ''}
                        </div>
                      )}
                      {it.removed && it.removed.length > 0 && (
                        <div className="text-[11px] text-red-400/90 pl-4 mt-0.5">
                          - Sem: {it.removed.join(', ')}
                        </div>
                      )}
                      {it.added && it.added.length > 0 && (
                        <div className="text-[11px] text-emerald-400/90 pl-4 mt-0.5">
                          + Adicionais: {it.added.map((a) => `${a.name} x${a.qty}`).join(', ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Totais e Botões de Ação */}
                <div className="pt-2.5 border-t border-[var(--line)]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-baseline gap-3">
                    <div className="text-xs text-[var(--muted)]">
                      Total:{' '}
                      <b className="text-base text-white font-mono font-black">
                        {fmtBRL(order.total)}
                      </b>
                    </div>
                    {order.deliveryFee ? (
                      <span className="text-[11px] text-amber-300">
                        Taxa de entrega: {fmtBRL(order.deliveryFee)}
                        {order.deliveryFeeRegion ? ` • ${order.deliveryFeeRegion}` : ''}
                      </span>
                    ) : null}
                    {order.invoiceRequested && (
                      <span className="text-[11px] text-blue-300">
                        NF solicitada
                        {order.invoiceDocument ? ` • CPF/CNPJ: ${order.invoiceDocument}` : ''} •{' '}
                        {order.invoiceStatus || 'pendente_emissao'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" aria-label={'Editar status do pedido '+padTicket(order.ticketNumber)} title="Editar status" disabled={isProcessing===order.id} className="rounded p-1 text-zinc-400 hover:text-white" onClick={()=>{setEditingStatus(editingStatus===order.id?'':order.id);setStatusDraft(['pendente','aceito','em preparo','pronto','concluído'].includes(currentStatus)?currentStatus:isConcluido?'concluído':'aceito')}}><Pencil size={13}/></button>
                    {editingStatus===order.id&&<form className="flex flex-wrap items-center gap-2" onSubmit={async e=>{e.preventDefault();if(await handleUpdateStatus(order.id,statusDraft))setEditingStatus('')}}>
                      <select aria-label="Novo status do pedido" value={statusDraft} onChange={e=>setStatusDraft(e.target.value)} className="rounded border border-zinc-600 bg-zinc-900 p-1 text-xs text-white">{['pendente','aceito','em preparo','pronto','concluído'].map(value=><option key={value} value={value}>{value}</option>)}</select>
                      <button type="submit" disabled={isProcessing===order.id} className="sc-btn-ghost text-xs">Salvar status</button>
                      <button type="button" className="sc-btn-ghost text-xs" onClick={()=>setEditingStatus('')}>Cancelar</button>
                    </form>}
                  </div>

                  {/* Fluxo de Status Manual: Pendente -> Aceitar -> Pronto -> Concluído */}
                  <div className="flex items-center gap-2">
                    {isPendente && (
                      <>
                        <button
                          type="button"
                          disabled={isProcessing === order.id}
                          onClick={() => handleUpdateStatus(order.id, 'aceito')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 shadow-sm"
                        >
                          <CheckCircle2 size={13} />
                          <span>Aceitar Pedido</span>
                        </button>

                        <button
                          type="button"
                          disabled={isProcessing === order.id}
                          onClick={() => setRejectModalOrder(order)}
                          className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-bold flex items-center gap-1.5 transition-all"
                        >
                          <XCircle size={13} />
                          <span>Recusar</span>
                        </button>
                      </>
                    )}

                    {isAceito&&<button type="button" disabled={isProcessing===order.id} className="sc-btn" onClick={()=>handleUpdateStatus(order.id,'em preparo')}>Iniciar preparo</button>}
                    {isPreparo && (
                      <>
                        <button
                          type="button"
                          disabled={isProcessing === order.id}
                          onClick={() => handleUpdateStatus(order.id,'pronto')}
                          className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 shadow-sm cursor-pointer"
                        >
                          <CheckCircle2 size={13} />
                          <span>
                            Marcar Pronto
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={isProcessing === order.id}
                          onClick={() => setRejectModalOrder(order)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#27272a] hover:bg-red-500/20 text-[var(--muted)] hover:text-red-300 text-xs transition-colors cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </>
                    )}
                    {isPronto&&isDelivery&&!order.motoboyId&&<button type="button" disabled={isProcessing===order.id} className="sc-btn" onClick={()=>handleTriggerPronto(order)}>Despachar com motoboy</button>}
                    {isPronto && (!isDelivery||!!order.motoboyId) && (
                      <button
                        type="button"
                        disabled={isProcessing === order.id}
                        onClick={() => handleUpdateStatus(order.id, 'concluído')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 shadow-sm"
                      >
                        <CheckCircle2 size={13} />
                        <span>Entregue / Concluído</span>
                      </button>
                    )}

                    {(isConcluido || isRecusado) && (
                      <button
                        type="button"
                        disabled={isProcessing === order.id}
                        onClick={() => handleUpdateStatus(order.id, 'aceito')}
                        className="px-2.5 py-1 rounded bg-[#27272a] hover:bg-[#3f3f46] text-[var(--silver)] hover:text-white text-[11px] transition-colors"
                      >
                        Reabrir
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}</div></details>)}
        </div>
      )}

      </>}
      {/* Modal de Confirmação para Recusar Pedido */}
      {rejectModalOrder && (
        <div className="sc-modal-backdrop" onClick={() => setRejectModalOrder(null)}>
          <div className="sc-modal max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="sc-modal-header">
              <div className="flex items-center gap-2 text-red-400">
                <AlertTriangle size={18} />
                <span className="sc-modal-title">Recusar Pedido</span>
              </div>
            </div>

            <div className="py-2 text-xs text-[var(--silver)] space-y-2">
              <p>
                Deseja realmente recusar o pedido da comanda{' '}
                <b className="text-white">#{padTicket(rejectModalOrder.ticketNumber)}</b> (
                {rejectModalOrder.customerName})?
              </p>
              <p className="text-[11px] text-[var(--muted)]">
                O status será alterado para <b>"recusado"</b> e os ingredientes consumidos serão
                estornados automaticamente para o estoque.
              </p>
            </div>

            <div className="sc-form-actions pt-3">
              <button
                type="button"
                className="sc-btn-primary !bg-red-600 hover:!bg-red-500"
                disabled={isProcessing === rejectModalOrder.id}
                onClick={handleConfirmReject}
              >
                Sim, Recusar e Estornar
              </button>
              <button
                type="button"
                className="sc-btn-ghost"
                onClick={() => setRejectModalOrder(null)}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Seleção de Motoboy ao Marcar Delivery como Pronto */}
      {dispatchShare&&<div className="sc-modal-backdrop" onClick={()=>setDispatchShare(null)}><section role="dialog" aria-modal="true" aria-label="Concluir despacho" className="sc-card w-[calc(100%-2rem)] max-w-lg space-y-3 p-4" onClick={e=>e.stopPropagation()}>
        <h3 className="font-bold">Despacho confirmado · {dispatchShare.courier.name}</h3>
        <p className="text-xs text-zinc-400">Escolha Despacho direto para liberar a entrega ou envie os dados pelo WhatsApp. A taxa já está registrada para o motoboy.</p>
        <textarea aria-label="Mensagem do despacho" readOnly rows={10} className="w-full rounded border border-zinc-700 bg-zinc-950 p-2 text-xs" value={courierDispatchText(dispatchShare.order,dispatchShare.courier.name)}/>
        {dispatchShare.courier.whatsappDispatch&&<p className="text-xs text-zinc-400">Avisos automáticos ativados neste perfil. Confira o histórico do WhatsApp antes de reenviar manualmente.</p>}
        <button type="button" className="sc-btn-primary inline-flex" onClick={()=>{const ticket=dispatchShare.order.ticketNumber;setDispatchShare(null);toast({title:'Despacho direto confirmado',description:`Comanda #${padTicket(ticket)} liberada para entrega. Motoboy e taxa mantidos, sem envio manual pelo WhatsApp.`})}}>Despacho direto</button>
        {!courierShareUrl(dispatchShare.courier.whatsappPhone||'','')?<p role="alert" className="text-xs text-amber-300">Cadastre o WhatsApp deste motoboy no perfil para enviar.</p>:<a className="sc-btn-ghost inline-flex ml-2" href={courierShareUrl(dispatchShare.courier.whatsappPhone||'',courierDispatchText(dispatchShare.order,dispatchShare.courier.name))} target="_blank" rel="noopener noreferrer">Enviar via WhatsApp</a>}
        {courierDispatchText(dispatchShare.order,dispatchShare.courier.name).length>12000&&<p className="text-xs text-amber-300">Mensagem extensa: copie o texto acima e cole na conversa aberta.</p>}
        <button type="button" className="sc-btn-ghost ml-2" onClick={()=>setDispatchShare(null)}>Fechar</button>
      </section></div>}

      {motoboyModalOrder && (
        <div className="sc-modal-backdrop" onClick={() => { if (!isProcessing) setMotoboyModalOrder(null) }}>
          <div className="sc-modal max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="sc-modal-header">
              <div className="flex items-center gap-2 text-purple-400">
                <Bike size={18} />
                <span className="sc-modal-title">
                  {assignmentOnly ? 'Alterar motoboy' : 'Despachar Entrega'}
                </span>
              </div>
            </div>

            <div className="py-2 text-xs text-[var(--silver)] space-y-3">
              <p>
                O pedido da comanda{' '}
                <b className="text-white">#{padTicket(motoboyModalOrder.ticketNumber)}</b>.{' '}
                {assignmentOnly
                  ? 'Remova o vínculo atual ou selecione outro entregador. O status, os valores da comanda e o estoque serão preservados.'
                  : 'Selecione o motoboy responsável pelo despacho. As taxas serão registradas no histórico desse entregador.'}
              </p>

              {motoboys.length === 0 && !assignmentOnly ? (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                  Nenhum motoboy ativo encontrado. Cadastre ou ative motoboys na aba "Motoboys".
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-zinc-300">
                    Entregador responsável
                  </label>
                  <select
                    aria-label="Entregador responsável pela comanda"
                    value={selectedMotoboyId}
                    onChange={(e) => setSelectedMotoboyId(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="">Sem motoboy</option>
                    {motoboyModalOrder.motoboyId &&
                      !motoboys.some((m) => m.id === motoboyModalOrder.motoboyId) && (
                        <option value={motoboyModalOrder.motoboyId}>
                          {motoboyModalOrder.motoboyName} (atual / inativo)
                        </option>
                      )}
                    {motoboys.map((mb) => (
                      <option key={mb.id} value={mb.id}>
                        {mb.name} {mb.plate ? `[${mb.plate}]` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="sc-form-actions flex-wrap pt-3">
              {assignmentOnly && (motoboyModalOrder.motoboyId || motoboyModalOrder.motoboyName) && (
                <button
                  type="button"
                  disabled={!!isProcessing}
                  onClick={() => void saveAssignment(null)}
                  className="sc-btn-ghost text-red-400"
                >
                  Remover motoboy
                </button>
              )}
              <button
                type="button"
                className="sc-btn-primary !bg-purple-600 hover:!bg-purple-500 flex items-center gap-1.5"
                disabled={
                  isProcessing === motoboyModalOrder.id ||
                  (!assignmentOnly && !motoboys.some((m) => m.id === selectedMotoboyId))
                }
                onClick={handleConfirmMotoboyDispatch}
              >
                <UserCheck size={14} />
                <span>
                  {isProcessing === motoboyModalOrder.id
                    ? 'Salvando…'
                    : assignmentOnly
                      ? 'Salvar vínculo'
                      : 'Confirmar despacho'}
                </span>
              </button>
              <button
                type="button"
                className="sc-btn-ghost"
                disabled={!!isProcessing}
                onClick={() => setMotoboyModalOrder(null)}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
export default TabPedidosOnline

