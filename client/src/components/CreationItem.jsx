
import React, { useState } from 'react'
import Markdown from 'react-markdown'


const CreationItem = ({ item }) => {

  const [expanded,setExpanded] =useState(false)
  return (
    <div onClick={()=> setExpanded(!expanded)} className='max-w-5xl cursor-pointer rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--foreground)] shadow-sm transition-all duration-200 hover:border-slate-400/60 hover:bg-[var(--surface-subtle)] hover:shadow-md'>
      <div className='flex justify-between items-center gap-4'>

        {/* Left Side */}
        <div>
          <h2 className='mb-1 text-sm font-bold tracking-wide text-[var(--foreground)]'>
            {item.prompt}
          </h2>
          <p className='text-xs font-light text-[var(--muted)]'>
            {item.type} • {new Date(item.created_at).toLocaleDateString() || 'Invalid Date'}
          </p>
        </div>

        {/* Right Side Button */}
        <span className='shrink-0 scale-95 rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]'>
          {item.type}
        </span>

      </div>
      {
        expanded && (
          <div>
            {item.type==='image' ? (
              <div>
                <img src={item.content} alt="image" className='mt-4 w-full max-w-md rounded-xl border border-white/10 shadow' />
              </div>
            ):(
              <div className='mt-4 h-full max-w-none border-t border-[var(--border)] pt-4 text-sm leading-relaxed text-[var(--foreground)]'>
                <div className='reset-tw creation-markdown'>
                  <Markdown>{item.content}</Markdown>
                </div>
              </div>
            )}
          </div>
        )
      }
    </div>
  )
}

export default CreationItem
