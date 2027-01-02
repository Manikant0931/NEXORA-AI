import React from 'react'
import { useUser } from '@clerk/clerk-react'
import Navbar from '../components/Navbar'
import AuthenticatedHome from './AuthenticatedHome'
import Hero from '../components/Hero'
import RepoAnalyzerShowcase from '../components/RepoAnalyzerShowcase'
import MultiplayerShowcase from '../components/MultiplayerShowcase'
import Showcase from '../components/Showcase'
import AiTools from '../components/AiTools'
import Testimonial from '../components/Testimonial'
import Plan from '../components/Plan'
import Footer from '../components/Footer'

const Home = ({ onOpenChat }) => {
  const { isLoaded, user } = useUser()

  if (!isLoaded) {
    return (
      <main className="app-frame min-h-screen px-5 pt-24">
        <Navbar />
        <div className="mx-auto max-w-6xl animate-pulse space-y-5 py-16">
          <div className="h-8 w-40 rounded-lg bg-white/[0.06]" />
          <div className="h-14 w-2/3 rounded-xl bg-white/[0.06]" />
          <div className="h-28 rounded-2xl bg-white/[0.06]" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((item) => <div key={item} className="h-36 rounded-2xl bg-white/[0.06]" />)}
          </div>
        </div>
      </main>
    )
  }

  if (user) {
    return (
      <main className="min-h-screen bg-[var(--background)] text-white selection:bg-indigo-300/25">
        <Navbar />
        <AuthenticatedHome />
      </main>
    )
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-[var(--background)] text-white selection:bg-violet-300/25">
      <Navbar />
      <Hero/>
      <RepoAnalyzerShowcase />
      <MultiplayerShowcase />
      <Showcase />
      <AiTools onOpenChat={onOpenChat} />
      <Testimonial/>
      <Plan/>
      <Footer/>
    </main>
  )
}

export default Home



