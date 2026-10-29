import CompanionCard from '@/components/CompanionCard'
import CompanionsList from '@/components/CompanionsList'
import CTA from '@/components/CTA'
import RecentSessionsLive from '@/components/RecentSessionsLive'
import { getAllCompanions, getRecentSessions } from '@/lib/actions/companion.actions'
import { loadRecentSessionsLive } from '@/lib/realtime'
import { getSubjectColor } from '@/lib/utils'
import React from 'react'

export const dynamic = 'force-dynamic';

const Page = async () => {
  const [companions, liveRecentSessions] = await Promise.all([
    getAllCompanions({ limit: 3 }),
    loadRecentSessionsLive(10),
  ]);
  const recentSessions = liveRecentSessions?.initialData ?? await getRecentSessions(10);

  return (
    <main>
      <h1>Popular Companions</h1>
      <section className='home-section overflow-scroll'>
        {companions.map((companion) => (
          <CompanionCard
            key={companion.id}
            {...companion}
            color={getSubjectColor(companion.subject)}
          />
        ))}
      </section>

      <section className='home-section'>
        {liveRecentSessions ? (
          <RecentSessionsLive
            initialData={liveRecentSessions.initialData}
            sealedQuery={liveRecentSessions.sealedQuery}
            limit={10}
          />
        ) : (
          <CompanionsList
            title="Recently completed sessions"
            companions={recentSessions}
            classNames="w-2/3 max-lg:w-full"
          />
        )}
        <CTA />
      </section>
    </main>
  )
}

export default Page
