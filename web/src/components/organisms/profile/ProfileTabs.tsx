interface ProfileTabsProps {
  tabs: string[];
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

import { useTranslations } from 'next-intl';

export default function ProfileTabs({ tabs, activeTab, setActiveTab }: ProfileTabsProps) {
  const t = useTranslations('ProfileTabs');
  return (
    <div className="mt-6">
      <div className="bb-seg tabs-container">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            aria-pressed={activeTab === tab}
            className={`bb-seg__opt tab-item ${activeTab === tab ? 'active is-active' : ''}`}
          >
            {t(tab)}
          </button>
        ))}
      </div>
    </div>
  );
}
