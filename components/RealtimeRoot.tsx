"use client"

import { createRealtimeClient } from "@neon/realtime/client"
import { RealtimeProvider } from "@neon/realtime-react"
import { useState, type ReactNode } from "react"

const realtimeUrl = process.env.NEXT_PUBLIC_NEON_REALTIME_URL

export default function RealtimeRoot({ children }: { children: ReactNode }) {
    const [client] = useState(() =>
        realtimeUrl ? createRealtimeClient({ url: realtimeUrl }) : null
    )

    if (!client) return <>{children}</>

    return <RealtimeProvider client={client}>{children}</RealtimeProvider>
}
