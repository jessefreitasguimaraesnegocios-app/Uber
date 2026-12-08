import { useEffect, useMemo, useState } from 'react';
import {
  Bike,
  Calculator,
  Car,
  History,
  Layers,
  Smartphone,
} from 'lucide-react';
import { DriverSetup } from './components/DriverSetup';
import { MobileOverlayGuide } from './components/MobileOverlayGuide';
import { PhoneOverlaySimulator } from './components/PhoneOverlaySimulator';
import { QuickAnalyzer } from './components/QuickAnalyzer';
import { RideHistory } from './components/RideHistory';
import {
  DriverConfig,
  ResolutionStatus,
  RideEvaluation,
  RideLogEntry,
  RideOffer,
  VehicleType,
} from './types/ride';
import {
  calculateCostPerKm,
  DEFAULT_DRIVER_CONFIG,
  formatBRL,
  switchVehicleType,
} from './utils/rideEvaluator';

type TabKey = 'overlay' | 'analyzer' | 'setup' | 'history' | 'mobile';

const CONFIG_STORAGE_KEY = 'rotacerta_driver_config_v1';
const LOGS_STORAGE_KEY = 'rotacerta_ride_logs_v1';

function loadSavedConfig(): DriverConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_DRIVER_CONFIG;
    const parsed = JSON.parse(raw) as DriverConfig;
    if (parsed?.vehicle && parsed?.rules && parsed?.automation) {
      return {
        ...DEFAULT_DRIVER_CONFIG,
        ...parsed,
        vehicle: {
          ...DEFAULT_DRIVER_CONFIG.vehicle,
          ...parsed.vehicle,
          vehicleType: parsed.vehicle.vehicleType ?? 'carro',
        },
        rules: {
          ...DEFAULT_DRIVER_CONFIG.rules,
          ...parsed.rules,
        },
        automation: {
          ...DEFAULT_DRIVER_CONFIG.automation,
          ...parsed.automation,
        },
        savedProfiles: {
          ...DEFAULT_DRIVER_CONFIG.savedProfiles,
          ...(parsed.savedProfiles ?? {}),
        },
      };
    }
  } catch {
    // Fallback to defaults
  }
  return DEFAULT_DRIVER_CONFIG;
}

function loadSavedLogs(): RideLogEntry[] {
  try {
    const raw = localStorage.getItem(LOGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RideLogEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('overlay');
  const [desktopPanel, setDesktopPanel] = useState<Exclude<TabKey, 'overlay'>>(
    'setup'
  );
  const [config, setConfig] = useState<DriverConfig>(loadSavedConfig);
  const [logs, setLogs] = useState<RideLogEntry[]>(loadSavedLogs);
  const [externalOffer, setExternalOffer] = useState<RideOffer | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(logs));
    } catch {
      // Ignore storage quota errors
    }
  }, [logs]);

  const costBreakdown = useMemo(() => calculateCostPerKm(config), [config]);

  const shiftNetProfit = useMemo(() => {
    return logs
      .filter(
        (item) =>
          item.resolution === 'accepted_auto' ||
          item.resolution === 'accepted_manual'
      )
      .reduce((sum, item) => sum + item.evaluation.netProfit, 0);
  }, [logs]);

  const handleToggleAssistant = () => {
    setConfig((prev) => ({
      ...prev,
      automation: {
        ...prev.automation,
        assistantEnabled: !prev.automation.assistantEnabled,
      },
    }));
  };

  const handleToggleSound = () => {
    setConfig((prev) => ({
      ...prev,
      automation: {
        ...prev.automation,
        soundEnabled: !prev.automation.soundEnabled,
      },
    }));
  };

  const handleResolveRide = (
    offer: RideOffer,
    evaluation: RideEvaluation,
    resolution: ResolutionStatus
  ) => {
    const entry: RideLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      offer,
      evaluation,
      resolution,
      resolvedAt: Date.now(),
    };
    setLogs((prev) => [entry, ...prev].slice(0, 100));

    if (resolution === 'accepted_auto' || resolution === 'accepted_manual') {
      setConfig((prev) => ({
        ...prev,
        vehicle: {
          ...prev.vehicle,
          odometerKm: Math.round(prev.vehicle.odometerKm + evaluation.totalKm),
        },
      }));
    }
  };

  const handleSendToSimulator = (offer: RideOffer) => {
    setExternalOffer(offer);
    setActiveTab('overlay');
  };

  const handleSelectNav = (tab: TabKey) => {
    setActiveTab(tab);
    if (tab !== 'overlay') {
      setDesktopPanel(tab);
    }
  };

  const vehicleType: VehicleType = config.vehicle.vehicleType ?? 'carro';
  const isMoto = vehicleType === 'moto';

  const handleVehicleSwitch = (targetType: VehicleType) => {
    setConfig((prev) => switchVehicleType(prev, targetType));
  };

  const navItems: Array<{
    id: TabKey;
    label: string;
    mobileLabel: string;
    icon: typeof Layers;
  }> = [
    {
      id: 'overlay',
      label: 'Sobreposição',
      mobileLabel: 'Tela',
      icon: Layers,
    },
    {
      id: 'analyzer',
      label: 'Leitor',
      mobileLabel: 'Leitor',
      icon: Calculator,
    },
    {
      id: 'setup',
      label: 'Veículo e Regras',
      mobileLabel: isMoto ? 'Moto' : 'Carro',
      icon: isMoto ? Bike : Car,
    },
    {
      id: 'history',
      label: 'Histórico',
      mobileLabel: 'Histórico',
      icon: History,
    },
    {
      id: 'mobile',
      label: 'Celular',
      mobileLabel: 'Celular',
      icon: Smartphone,
    },
  ];

  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#F4F7FA]">
      {/* Top Bar — 3-zone contract on desktop, compact 52px sticky bar on mobile */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0F14]/90 backdrop-blur-md">
        <div className="mx-auto flex h-[52px] max-w-7xl items-center justify-between gap-8 px-4 sm:h-16 sm:px-6">
          {/* Zone 1: Single-line wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overlay');
            }}
            className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            RotaCerta
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Navegação principal"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-400"
          >
            {navItems.map((item) => {
              const isSelected =
                item.id === 'overlay'
                  ? activeTab === 'overlay'
                  : desktopPanel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-white ${
                    isSelected
                      ? 'text-white underline decoration-emerald-400 decoration-2 underline-offset-8'
                      : ''
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleToggleAssistant}
              className={`min-h-[38px] sm:min-h-[42px] rounded-xl px-3.5 sm:px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                config.automation.assistantEnabled
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {config.automation.assistantEnabled
                ? 'Pausar Assistente'
                : 'Ativar Assistente'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pt-4 pb-24 sm:px-6 sm:pt-6 md:pb-10">
        {/* Driver Vehicle & Shift Summary Strip */}
        <section className="mb-6 rounded-2xl border border-white/10 bg-[#131922] px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div>
              <h1 className="text-base sm:text-lg font-bold text-white text-balance">
                Assistente de Corridas Uber e 99
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
                <span>{config.vehicle.carModel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {config.vehicle.odometerKm.toLocaleString('pt-BR')} km
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {config.vehicle.kmPerLiter.toFixed(1).replace('.', ',')} km/L
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono tabular-nums">
              {/* Quick Carro / Moto Mode Switcher */}
              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#0B0F14] p-1 font-sans">
                <button
                  type="button"
                  onClick={() => handleVehicleSwitch('carro')}
                  className={`min-h-[34px] flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    !isMoto
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Car className="h-3.5 w-3.5" />
                  Carro
                </button>
                <button
                  type="button"
                  onClick={() => handleVehicleSwitch('moto')}
                  className={`min-h-[34px] flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    isMoto
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Bike className="h-3.5 w-3.5" />
                  Moto
                </button>
              </div>

              <div>
                <span className="font-sans text-slate-400">
                  Custo {isMoto ? 'moto' : 'carro'}:{' '}
                </span>
                <strong className="text-slate-100">
                  {formatBRL(costBreakdown.totalPerKm)}/km
                </strong>
              </div>
              <div>
                <span className="font-sans text-slate-400">Meta mínima: </span>
                <strong className="text-emerald-400">
                  {formatBRL(config.rules.minPerKmTotal)}/km
                </strong>
              </div>
              <div>
                <span className="font-sans text-slate-400">Lucro turno: </span>
                <strong className="text-white">
                  {formatBRL(shiftNetProfit)}
                </strong>
              </div>
            </div>
          </div>
        </section>

        {/* Desktop 2-Column Workspace (lg+) */}
        <div className="hidden lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
          <div className="lg:col-span-5">
            <PhoneOverlaySimulator
              config={config}
              onToggleAssistant={handleToggleAssistant}
              onToggleSound={handleToggleSound}
              onResolveRide={handleResolveRide}
              externalOffer={externalOffer}
              onClearExternalOffer={() => setExternalOffer(null)}
            />
          </div>

          <div className="lg:col-span-7 space-y-4">
            {/* Sub-panel Switcher for Right Column */}
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#131922] p-1">
              {(
                [
                  { id: 'setup', label: 'Veículo e Regras' },
                  { id: 'analyzer', label: 'Leitor de Oferta' },
                  { id: 'history', label: `Histórico (${logs.length})` },
                  { id: 'mobile', label: 'Sobreposição Celular' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDesktopPanel(tab.id)}
                  className={`min-h-[40px] flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    desktopPanel === tab.id
                      ? 'bg-[#1F2937] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {desktopPanel === 'setup' && (
              <DriverSetup config={config} onChange={setConfig} />
            )}
            {desktopPanel === 'analyzer' && (
              <QuickAnalyzer
                config={config}
                onSendToSimulator={handleSendToSimulator}
              />
            )}
            {desktopPanel === 'history' && (
              <RideHistory logs={logs} onClearHistory={() => setLogs([])} />
            )}
            {desktopPanel === 'mobile' && (
              <MobileOverlayGuide
                config={config}
                onImportConfig={(imported) => setConfig(imported)}
              />
            )}
          </div>
        </div>

        {/* Mobile / Tablet Single-View Tabs (< lg) */}
        <div className="lg:hidden">
          {activeTab === 'overlay' && (
            <PhoneOverlaySimulator
              config={config}
              onToggleAssistant={handleToggleAssistant}
              onToggleSound={handleToggleSound}
              onResolveRide={handleResolveRide}
              externalOffer={externalOffer}
              onClearExternalOffer={() => setExternalOffer(null)}
            />
          )}
          {activeTab === 'analyzer' && (
            <QuickAnalyzer
              config={config}
              onSendToSimulator={handleSendToSimulator}
            />
          )}
          {activeTab === 'setup' && (
            <DriverSetup config={config} onChange={setConfig} />
          )}
          {activeTab === 'history' && (
            <RideHistory logs={logs} onClearHistory={() => setLogs([])} />
          )}
          {activeTab === 'mobile' && (
            <MobileOverlayGuide
              config={config}
              onImportConfig={(imported) => setConfig(imported)}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Thumb-Zone Bottom Bar (<= 60px + safe area, keeps top+bottom < 15% viewport height) */}
      <nav
        aria-label="Navegação móvel"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#0B0F14]/95 backdrop-blur-md lg:hidden"
      >
        <div className="grid h-[60px] grid-cols-5 items-center pb-safe">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center px-1 transition-colors ${
                  isActive ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="mt-0.5 text-[10px] font-medium tracking-tight truncate max-w-full">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
