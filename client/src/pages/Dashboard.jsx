import React, { useEffect, useState } from 'react'
import { dummyCreationData } from '../assets/assets'
import { Gem, Sparkles, Activity, Clock } from 'lucide-react'
import { useAuth } from '@clerk/clerk-react'
import api from '../config/api'
import CreationItem from '../components/CreationItem'
import { motion } from 'framer-motion'

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5 } }
}

const Dashboard = () => {
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const [creations, setCreations] = useState([])
  const [loading, setLoading] = useState(true)
  const [planStatus, setPlanStatus] = useState(null)
  const [planLoading, setPlanLoading] = useState(true)

  const getDashboardData = async () => {
    // Simulate network delay for loading effect
    setTimeout(() => {
       setCreations(dummyCreationData)
       setLoading(false)
    }, 1000)
  }

  useEffect(() => {
    getDashboardData()
  }, [])

  useEffect(() => {
    let cancelled = false
    const loadPlanStatus = async () => {
      if (!isLoaded) return
      if (!isSignedIn) {
        setPlanStatus({ planName: 'Starter', paidUntil: null })
        setPlanLoading(false)
        return
      }

      try {
        const token = await getToken()
        const { data } = await api.get('/api/payments/status', {
          headers: { Authorization: `Bearer ${token}` }
        })
        if (!cancelled && data.success) setPlanStatus(data)
      } catch (error) {
        console.error('Could not load active plan status:', error)
        if (!cancelled) setPlanStatus(null)
      } finally {
        if (!cancelled) setPlanLoading(false)
      }
    }

    loadPlanStatus()
    return () => {
      cancelled = true
    }
  }, [getToken, isLoaded, isSignedIn])

  return (
    <div className='w-full'>
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-violet-300">Workspace overview</p>
        <h1 className="text-3xl font-outfit font-semibold text-white sm:text-4xl">Welcome back</h1>
        <p className="mt-2 text-sm text-slate-400">A quick look at what’s happening in your workspace.</p>
      </motion.div>

      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10'
      >
        {/* Total Creations Card */}
        <motion.div variants={itemVariants} className='glass-card flex items-center gap-4 p-5 sm:p-6'>
          <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-violet-300/10 bg-violet-300/[0.08] text-violet-200'>
            <Sparkles className='h-5 w-5' />
          </div>
          <div>
            <p className='text-xs font-semibold uppercase tracking-wide text-slate-500'>Total creations</p>
            {loading ? (
               <div className="h-8 w-16 bg-neutral-800 animate-pulse rounded mt-1"></div>
            ) : (
               <h2 className='text-3xl font-bold text-white mt-1'>{creations.length}</h2>
            )}
          </div>
        </motion.div>

        {/* Active Plan Card */}
        <motion.div variants={itemVariants} className='glass-card flex items-center gap-4 p-5 sm:p-6'>
          <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-indigo-300/10 bg-indigo-300/[0.08] text-indigo-200'>
            <Gem className='h-5 w-5' />
          </div>
          <div>
            <p className='text-xs font-semibold uppercase tracking-wide text-slate-500'>Active plan</p>
            {planLoading ? (
               <div className="h-8 w-24 bg-neutral-800 animate-pulse rounded mt-1"></div>
            ) : (
                <>
                  <h2 className='text-2xl font-bold text-white mt-1'>
                    {planStatus?.planName || 'Unavailable'}
                  </h2>
                  {planStatus?.paidUntil && (
                    <p className='mt-1 text-xs text-slate-400'>
                      Until {new Date(planStatus.paidUntil).toLocaleDateString('en-IN')}
                    </p>
                  )}
                </>
            )}
          </div>
        </motion.div>
        
        {/* Output Quality (Dummy) */}
        <motion.div variants={itemVariants} className='glass-card flex items-center gap-4 p-5 sm:p-6'>
          <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-300/10 bg-emerald-300/[0.08] text-emerald-200'>
            <Activity className='h-5 w-5' />
          </div>
          <div>
            <p className='text-xs font-semibold uppercase tracking-wide text-slate-500'>Generation health</p>
             {loading ? (
               <div className="h-8 w-20 bg-neutral-800 animate-pulse rounded mt-1"></div>
            ) : (
               <h2 className='text-3xl font-bold text-white mt-1'>Excellent</h2>
            )}
          </div>
        </motion.div>

        {/* Time Saved (Dummy) */}
        <motion.div variants={itemVariants} className='glass-card flex items-center gap-4 p-5 sm:p-6'>
          <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/10 bg-amber-300/[0.08] text-amber-200'>
            <Clock className='h-5 w-5' />
          </div>
          <div>
            <p className='text-xs font-semibold uppercase tracking-wide text-slate-500'>Time saved</p>
            {loading ? (
               <div className="h-8 w-20 bg-neutral-800 animate-pulse rounded mt-1"></div>
            ) : (
               <h2 className='text-3xl font-bold text-white mt-1'>12h 4m</h2>
            )}
          </div>
        </motion.div>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4, duration: 0.5 }}
        className='glass-card rounded-2xl p-5 text-white sm:p-7'
      >
        <div className="mb-5 flex items-center justify-between border-b border-white/[0.08] pb-4">
           <div>
             <h3 className='text-lg font-outfit font-semibold text-white'>Recent activity</h3>
             <p className="mt-1 text-xs text-slate-500">Your latest generated work.</p>
           </div>
           <button className="rounded-lg px-3 py-2 text-xs font-semibold text-violet-200 transition hover:bg-white/[0.05]">View all</button>
        </div>
        
        <div className='space-y-4'>
          {loading ? (
             // Skeletons
             [1,2,3].map((i) => (
                <div key={i} className="w-full h-20 bg-neutral-900 animate-pulse rounded-xl"></div>
             ))
          ) : creations.length > 0 ? (
            creations.map((item, index) => (
               <motion.div
                 key={item.id}
                 initial={{ opacity: 0, x: -20 }}
                 animate={{ opacity: 1, x: 0 }}
                 transition={{ delay: 0.5 + (index * 0.1) }}
               >
                 <CreationItem item={item}/>
               </motion.div>
            ))
          ) : (
             <div className="text-center py-12 flex flex-col items-center">
                <div className="w-24 h-24 bg-neutral-900 rounded-full flex items-center justify-center mb-4 border border-white/5 shadow-inner">
                   <Sparkles className="w-10 h-10 text-gray-600" />
                </div>
                <p className="text-gray-300 text-lg font-medium">No creations yet</p>
                <p className="text-gray-500 text-sm mt-1">Start generating content to see your history here.</p>
             </div>
          )}
        </div>
      </motion.div>
    </div>
  )
}

export default Dashboard
