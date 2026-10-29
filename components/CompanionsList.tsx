import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { getSubjectColor } from "@/lib/utils"
import Image from "next/image"
import Link from "next/link"


type CompanionListItem = CompanionSummary & Partial<Pick<SessionCompanion, "sessionId" | "hasTranscript">>

interface CompanionsListProps {
    title: string
    companions?: CompanionListItem[]
    classNames?: string
    showTranscript?: boolean
}


const CompanionsList = ({ title, companions, classNames, showTranscript = false }: CompanionsListProps) => {
    const columnCount = showTranscript ? 4 : 3

    return (
        <article className={cn("companion-list", classNames)}>
            <h2 className="font-bold text-3xl">{title}</h2>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="text-lg w-2/3">Lessons</TableHead>
                        <TableHead className="text-lg">Subject</TableHead>
                        <TableHead className="text-lg text-right">Duration</TableHead>
                        {showTranscript && <TableHead className="text-lg text-right">Transcript</TableHead>}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {companions && companions.length > 0 ? companions.map(({ id, subject, name, duration, topic, sessionId, hasTranscript }) => (
                        <TableRow key={sessionId ?? id}>
                            <TableCell>
                                <Link href={`/companions/${id}`}>
                                    <div className="flex items-center gap-2">
                                        <div className="size-[72px] flex items-center justify-center rounded-lg max-md:hidden" style={{ backgroundColor: getSubjectColor(subject) }}>

                                            <Image
                                                src={`/icons/${subject}.svg`}
                                                alt={subject}
                                                width={35}
                                                height={35} />
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <p className="font-bold text-2xl">
                                                {name}
                                            </p>
                                            <p className="text-lg">{topic}</p>
                                        </div>
                                    </div>
                                </Link>
                            </TableCell>
                            <TableCell>
                                <div className="subject-badge w-fit max-md:hidden">
                                    {subject}
                                </div>
                                <div className="flex items-center justify-center rounded-lg w-fit  p-2 md:hidden" style={{ backgroundColor: getSubjectColor(subject) }}>
                                    <Image
                                        src={`/icons/${subject}.svg`}
                                        alt={subject}
                                        width={18}
                                        height={18}
                                    />
                                </div>
                            </TableCell>
                            <TableCell>
                                <div className="flex items-center gap-2 w-full justify-end">
                                    <p className="text-2xl">{duration} {' '}
                                        <span className="max-md:hidden">mins</span>
                                    </p>
                                    <Image src={"/icons/clock.svg"} alt="minutes" width={14} height={14} className="md:hidden" />
                                </div>
                            </TableCell>
                            {showTranscript && (
                                <TableCell className="text-right">
                                    {sessionId && hasTranscript ? (
                                        <Link
                                            href={`/api/transcripts/${sessionId}`}
                                            className="text-primary font-semibold underline underline-offset-4"
                                        >
                                            Transcript
                                        </Link>
                                    ) : (
                                        <span className="text-muted-foreground">—</span>
                                    )}
                                </TableCell>
                            )}
                        </TableRow>
                    )) : (
                        <TableRow>
                            <TableCell colSpan={columnCount} className="text-center text-muted-foreground py-6">
                                No sessions yet.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </article>
    )
}

export default CompanionsList
