import { useQuery } from "@tanstack/react-query";
import { Clock3 } from "lucide-react";

type PrayerChange = {
  name: string;
  from: string;
  to: string;
};

type ChangeDate = {
  date: string;
  daysUntil: number;
  prayers: PrayerChange[];
};

type PrayerTimeChangesResponse = {
  changes: ChangeDate[];
};

async function getPrayerTimeChanges(): Promise<PrayerTimeChangesResponse> {
  const response = await fetch("/api/prayer-time-changes", {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Unable to load prayer time changes");
  }

  return response.json();
}

function formatChangeDate(change: ChangeDate) {
  if (change.daysUntil === 1) return "tomorrow";

  const [year, month, day] = change.date.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return `on ${new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(date)}`;
}

export function IqamaChangeNotice() {
  const { data } = useQuery({
    queryKey: ["/api/prayer-time-changes"],
    queryFn: getPrayerTimeChanges,
    refetchInterval: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  const changes = data?.changes?.filter((change) => change.prayers.length > 0);
  if (!changes?.length) return null;

  return (
    <section
      aria-label="Iqamah time changes"
      role="status"
      className="w-full border-b border-amber-200/80 bg-amber-50 px-4 py-2.5 text-amber-950"
    >
      <div className="mx-auto flex max-w-7xl items-start gap-2.5">
        <Clock3
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          {changes.map((change) => (
            <div
              key={change.date}
              className="flex min-w-0 flex-col items-start gap-x-2 gap-y-1 text-xs leading-5 sm:flex-row sm:flex-wrap sm:items-center sm:text-sm"
            >
              <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-amber-900">
                Iqamah times changing {formatChangeDate(change)}
              </span>
              <span className="flex min-w-0 flex-col items-start gap-x-1.5 gap-y-0.5 text-amber-900/85 sm:flex-row sm:flex-wrap sm:items-center">
                {change.prayers.map((prayer, index) => (
                  <span key={`${change.date}-${prayer.name}`} className="whitespace-nowrap">
                    {index > 0 && <span aria-hidden="true" className="mr-1.5 hidden text-amber-600 sm:inline">·</span>}
                    <span className="font-medium">{prayer.name}</span>{" "}
                    <span>{prayer.from}</span>
                    <span aria-hidden="true" className="mx-1 text-amber-700">→</span>
                    <span className="font-medium">{prayer.to}</span>
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
