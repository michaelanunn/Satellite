import { useEffect, useState } from "react";
import { msUntilTomorrow } from "@/lib/core/home";
import { todayIso } from "@/lib/format";

/** Today's date on this device's clock; it turns over at local midnight while the page is open. */
export function useToday(): string {
  const [day, setDay] = useState(todayIso);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      setDay(todayIso());
      clearTimeout(timer);
      timer = setTimeout(check, msUntilTomorrow(new Date()) + 500);
    };
    check();
    // A sleeping laptop or a background tab can miss the timer.
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return day;
}
