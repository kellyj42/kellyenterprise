export interface DatePeriod {
  from: string;
  to: string;
}

function shiftDateByMonth(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const targetMonth = new Date(Date.UTC(year, month - 1 + months, 1));
  const targetYear = targetMonth.getUTCFullYear();
  const targetMonthIndex = targetMonth.getUTCMonth();
  const lastDay = new Date(
    Date.UTC(targetYear, targetMonthIndex + 1, 0)
  ).getUTCDate();
  const targetDay = Math.min(day, lastDay);

  return [
    targetYear.toString().padStart(4, "0"),
    (targetMonthIndex + 1).toString().padStart(2, "0"),
    targetDay.toString().padStart(2, "0"),
  ].join("-");
}

export function getPreviousMonthPeriod(period: DatePeriod): DatePeriod {
  return {
    from: shiftDateByMonth(period.from, -1),
    to: shiftDateByMonth(period.to, -1),
  };
}
