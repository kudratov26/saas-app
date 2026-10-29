"use client"

import type { SealedLiveQuery } from "@neon/realtime/client"
import { useLiveQuery } from "@neon/realtime-react"
import { useCallback, useState } from "react"

import CompanionsList from "@/components/CompanionsList"

interface RecentSessionsLiveProps {
    initialData: SessionCompanion[]
    sealedQuery: SealedLiveQuery<SessionCompanion>
    limit: number
}

export default function RecentSessionsLive({
    initialData,
    sealedQuery,
    limit,
}: RecentSessionsLiveProps) {
    const [query] = useState(sealedQuery)

    const refreshQuery = useCallback(async () => {
        const response = await fetch("/api/realtime/recent-sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ limit }),
        })

        if (!response.ok) {
            throw new Error(`Could not renew the live query (${response.status})`)
        }

        return (await response.json()) as SealedLiveQuery<SessionCompanion>
    }, [limit])

    const { data } = useLiveQuery(query, { initialData, refreshQuery })
    const companions = data ? [...data] : initialData

    return (
        <CompanionsList
            title="Recently completed sessions"
            companions={companions}
            classNames="w-2/3 max-lg:w-full"
        />
    )
}
