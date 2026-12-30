import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import { Today } from './screens/Today';
import { WeightScreen } from './screens/Weight';
import { FoodScreen } from './screens/Food';
import { FastScreen } from './screens/Fast';
import { SettingsScreen } from './screens/Settings';

export type Tab = 'today' | 'weight' | 'food' | 'fast' | 'settings';

const TABS: { id: Tab; label: string; icon: string; view: ComponentType }[] = [
  { id: 'today', label: 'Today', icon: '☀︎', view: Today },
  { id: 'weight', label: 'Weight', icon: '⚖︎', view: WeightScreen },
  { id: 'food', label: 'Food', icon: '🍽', view: FoodScreen },
  { id: 'fast', label: 'Fast', icon: '◔', view: FastScreen },
  { id: 'settings', label: 'Settings', icon: '⚙︎', view: SettingsScreen },
];

function tabFromHash(): Tab {
  const h = location.hash.replace(/^#\/?/, '') as Tab;
  return TABS.some((t) => t.id === h) ? h : 'today';
}

export function navigate(tab: Tab) {
  location.hash = `/${tab}`;
}

export function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash);

  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  }, []);

  const current = TABS.find((t) => t.id === tab)!;
  const View = current.view;

  return (
    <div class="shell">
      <main class="content" id="main" aria-label={current.label}>
        <View />
      </main>
      <nav class="tabbar" aria-label="Sections">
        {TABS.map((t) => (
          <a
            key={t.id}
            href={`#/${t.id}`}
            class={t.id === tab ? 'tab active' : 'tab'}
            aria-current={t.id === tab ? 'page' : undefined}
          >
            <span class="tab-icon" aria-hidden="true">{t.icon}</span>
            <span class="tab-label">{t.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
