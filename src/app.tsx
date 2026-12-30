import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import { Today } from './screens/Today';
import { WeightScreen } from './screens/Weight';
import { FoodScreen } from './screens/Food';
import { FastScreen } from './screens/Fast';
import { SettingsScreen } from './screens/Settings';
import { TabIcon } from './components/TabIcon';

export type Tab = 'today' | 'weight' | 'food' | 'fast' | 'settings';

const TABS: { id: Tab; label: string; view: ComponentType }[] = [
  { id: 'today', label: 'Today', view: Today },
  { id: 'weight', label: 'Weight', view: WeightScreen },
  { id: 'food', label: 'Food', view: FoodScreen },
  { id: 'fast', label: 'Fast', view: FastScreen },
  { id: 'settings', label: 'Settings', view: SettingsScreen },
];

function tabFromHash(): Tab {
  const h = location.hash.replace(/^#\/?/, '') as Tab;
  return TABS.some((t) => t.id === h) ? h : 'today';
}

export function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash);

  useEffect(() => {
    const onHash = () => {
      setTab(tabFromHash());
      scrollTo(0, 0);
    };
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
            <TabIcon tab={t.id} />
            <span class="tab-label">{t.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
