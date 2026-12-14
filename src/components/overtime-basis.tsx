import { Tx } from "@/components/locale";
import { formatIdr } from "@/lib/format";

const KIND: Record<string, string> = {
  NATIONAL: "National holiday",
  JOINT: "Joint leave",
  COMPANY: "Company holiday",
  WEEKEND: "Weekend",
  WEEKDAY: "Weekday",
};

export function OvertimeBasis({ rateDetail, dayKind, appliedRate }: { rateDetail: string; dayKind: string; appliedRate: number }) {
  const method = rateDetail.startsWith("DAY_RATE") ? "Amount by day type" : rateDetail.startsWith("FIXED_HOURLY") ? "Fixed hourly amount" : "Based on formula";
  const segments = [...rateDetail.matchAll(/(WEEKDAY|WEEKEND|NATIONAL|JOINT|COMPANY) (\d+) (\d+)/g)];
  const kinds = segments.length > 0 ? segments.map((match) => match[1]) : dayKind.split("+").filter(Boolean);
  return (
    <p>
      <Tx text={method} />
      {kinds.map((kind, index) => (
        <span key={`${kind}-${index}`}>
          {" · "}
          <Tx text={KIND[kind] || "Weekday"} />
          {segments[index] ? ` ${segments[index][2]} min × ${formatIdr(Number(segments[index][3]))}` : ""}
        </span>
      ))}
      {segments.length === 0 && appliedRate > 0 ? ` · ${formatIdr(appliedRate)}` : ""}
      {rateDetail.includes("formula minimum applied") ? <> · <Tx text={"Formula minimum applied"} /></> : null}
    </p>
  );
}
