import {useEffect} from 'react'
import {useLocation} from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import {getCustomerToken,readTrackedOrders} from '@/lib/customerPortal'
import {publicMetricPage} from '@/lib/publicMetricPolicy'
import {recordPublicMetric,retireClarity,setPublicMetricsEnabled,protectPublicMetricPrivateArea} from '@/lib/publicMetrics'
/** No UI, external scripts, recorder, browser identifier or analytics cookie. */
export default function PublicAggregateMetrics(){
 const route=useLocation()
 useEffect(()=>{retireClarity()},[])
 useEffect(()=>{
  const page=publicMetricPage(import.meta.env.MODE,route.pathname,route.search,route.hash)
  if(!page){setPublicMetricsEnabled(false);return}
  if(getCustomerToken()||readTrackedOrders().length){protectPublicMetricPrivateArea();return}
  let active=true,observer:IntersectionObserver|undefined
  const click=(e:MouseEvent)=>{const target=e.target instanceof Element?e.target.closest('a[href="#cardapio"],a[href="/loja"],a[href="#loja"]'):null;if(target)recordPublicMetric('menu_click')}
  const observeMenu=()=>{const menu=document.getElementById('cardapio');if(!menu||!observer)return;observer.observe(menu)}
  const loaded=()=>observeMenu()
  void pb.send<{enabled:boolean}>('/backend/v1/public-metrics/status').then(result=>{if(!active)return;setPublicMetricsEnabled(result.enabled===true);recordPublicMetric('page_view');if(page==='menu')recordPublicMetric('menu_view');observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))recordPublicMetric('menu_view')},{threshold:0.15});observeMenu()}).catch(()=>{if(active)setPublicMetricsEnabled(false)})
  document.addEventListener('click',click,true);window.addEventListener('load',loaded)
  return()=>{active=false;setPublicMetricsEnabled(false);observer?.disconnect();document.removeEventListener('click',click,true);window.removeEventListener('load',loaded)}
 },[route.pathname,route.search])
 return null
}
