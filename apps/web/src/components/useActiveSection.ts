import { useEffect, useState } from 'react';

// Which of the named sections crosses a line a little above the middle of the screen, or null when
// none does, such as at the top of the page. It follows the page as it scrolls.
export function useActiveSection(ids: string[], enabled: boolean): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join(' ');
  useEffect(() => {
    setActive(null);
    if (!enabled || typeof IntersectionObserver === 'undefined') return;
    const order = key.split(' ');
    const crossing = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) crossing.add(entry.target.id);
          else crossing.delete(entry.target.id);
        }
        setActive(order.find((id) => crossing.has(id)) ?? null);
      },
      // A thin band 40% of the way down the screen.
      { rootMargin: '-40% 0px -59% 0px' },
    );
    for (const id of order) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [key, enabled]);
  return active;
}
