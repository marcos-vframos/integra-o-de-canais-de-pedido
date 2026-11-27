import {useEffect} from 'react'
import {useLocation} from 'react-router-dom'
import {useAuth} from '@/context/AuthContext'
import {lockOwnerPanel,ownerPanelForget,ownerPanelRemembered} from '@/lib/ownerPin'
/** Route changes revoke access; reload/unload cleanup must never impersonate an exit. */
export default function OwnerPanelLifecycle(){
 const {user,loading}=useAuth(),location=useLocation()
 useEffect(()=>{if(loading)return;if(!user)ownerPanelForget();else if(!location.pathname.startsWith('/painel-de-controle')&&ownerPanelRemembered(user.id))lockOwnerPanel()},[user?.id,loading,location.pathname])
 return null
}
