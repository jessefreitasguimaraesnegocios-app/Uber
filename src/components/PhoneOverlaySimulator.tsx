import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Ban,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  MapPin,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AppPlatform,
  DriverConfig,
  ResolutionStatus,
  RideEvaluation,
  RideOffer,
} from '../types/ride';
import {
  evaluateRide,
  formatBRL,
  formatKm,
  generateRandomRideOffer,
  getScenariosForVehicle,
} from '../utils/rideEvaluator';
import { playVerdictChime } from '../utils/soundAlert';

interface PhoneOverlaySimulatorProps {
  config: DriverConfig;
  onToggleAssistant: () => void;
  onToggleSound: () => void;
  onResolveRide: (
    offer: RideOffer,
    evaluation: RideEvaluation,
    resolution: ResolutionStatus
  ) => void;
  externalOffer: RideOffer | null;
  onClearExternalOffer: () => void;
}

export const PhoneOverlaySimulator: React.FC<PhoneOverlaySimulatorProps> = ({
  config,
  onToggleAssistant,
  onToggleSound,
  onResolveRide,
  externalOffer,
  onClearExternalOffer,
}) => {
  const vehicleType = config.vehicle.vehicleType ?? 'carro';
  const scenarios = useMemo(
    () => getScenariosForVehicle(vehicleType),
    [vehicleType]
  );

  const [screenPlatform, setScreenPlatform] = useState<'auto' | AppPlatform>(
    'auto'
  );
  const [autoRingEnabled, setAutoRingEnabled] = useState(false);
  const [activeOffer, setActiveOffer] = useState<RideOffer | null>(() => {
    const initial = getScenariosForVehicle(
      config.vehicle.vehicleType ?? 'carro'
    )[0];
    return {
      ...initial.offer,
      id: `ride_init_${Date.now()}`,
      createdAt: Date.now(),
    };
  });
  const [overlayExpanded, setOverlayExpanded] = useState(true);
  const [offerRemainingSec, setOfferRemainingSec] = useState(10);
  const [autoActionSecLeft, setAutoActionSecLeft] = useState<number | null>(
    null
  );
  const [autoActionCancelled, setAutoActionCancelled] = useState(false);
  const [lastOutcomeBanner, setLastOutcomeBanner] = useState<string | null>(
    null
  );

  const evaluation = useMemo(() => {
    if (!activeOffer) return null;
    return evaluateRide(activeOffer, config);
  }, [activeOffer, config]);

  const isPlatformMonitored = useMemo(() => {
    if (!activeOffer) return false;
    return activeOffer.platform === 'uber'
      ? config.rules.monitorUber
      : config.rules.monitor99;
  }, [activeOffer, config.rules.monitor99, config.rules.monitorUber]);

  const shouldRunAutoAction = useMemo(() => {
    if (
      !activeOffer ||
      !evaluation ||
      !config.automation.assistantEnabled ||
      !isPlatformMonitored ||
      autoActionCancelled
    ) {
      return null;
    }

    if (
      evaluation.verdict === 'good' &&
      config.automation.goodAction === 'auto_accept'
    ) {
      return 'accepted_auto' as ResolutionStatus;
    }
    if (
      evaluation.verdict === 'borderline' &&
      config.automation.borderlineAction === 'auto_decline'
    ) {
      return 'declined_auto' as ResolutionStatus;
    }
    if (
      evaluation.verdict === 'bad' &&
      (config.automation.badAction === 'auto_decline' ||
        config.automation.badAction === 'silent_dismiss')
    ) {
      return 'declined_auto' as ResolutionStatus;
    }

    return null;
  }, [
    activeOffer,
    evaluation,
    config.automation.assistantEnabled,
    config.automation.goodAction,
    config.automation.borderlineAction,
    config.automation.badAction,
    isPlatformMonitored,
    autoActionCancelled,
  ]);

  const resolvedIdRef = useRef<string | null>(null);

  const triggerOffer = (offer: RideOffer) => {
    resolvedIdRef.current = null;
    setActiveOffer(offer);
    setOfferRemainingSec(10);
    setAutoActionCancelled(false);
    setLastOutcomeBanner(null);

    const evalResult = evaluateRide(offer, config);
    const monitored =
      offer.platform === 'uber'
        ? config.rules.monitorUber
        : config.rules.monitor99;

    if (config.automation.assistantEnabled && monitored) {
      playVerdictChime(evalResult.verdict, config.automation.soundEnabled);
    }
  };

  const prevVehicleTypeRef = useRef(vehicleType);
  useEffect(() => {
    if (prevVehicleTypeRef.current !== vehicleType) {
      prevVehicleTypeRef.current = vehicleType;
      const firstScenario = getScenariosForVehicle(vehicleType)[0];
      triggerOffer({
        ...firstScenario.offer,
        id: `ride_switch_${vehicleType}_${Date.now()}`,
        createdAt: Date.now(),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleType]);

  useEffect(() => {
    if (externalOffer) {
      triggerOffer(externalOffer);
      onClearExternalOffer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalOffer]);

  const finalizeOffer = (resolution: ResolutionStatus) => {
    if (!activeOffer || !evaluation) return;
    if (resolvedIdRef.current === activeOffer.id) return;
    resolvedIdRef.current = activeOffer.id;

    onResolveRide(activeOffer, evaluation, resolution);

    const labelMap: Record<ResolutionStatus, string> = {
      accepted_auto: `Corrida ${activeOffer.category} aceita automaticamente (${formatBRL(activeOffer.fare)}).`,
      accepted_manual: `Corrida ${activeOffer.category} aceita por você (${formatBRL(activeOffer.fare)}).`,
      declined_auto: `Corrida ruim recusada automaticamente (economizou ${formatKm(evaluation.totalKm)}).`,
      declined_manual: `Corrida ${activeOffer.category} recusada por você.`,
      ignored_ring: `Corrida deixada tocar sem aceitar (${formatBRL(evaluation.grossPerKmTotal)}/km).`,
    };
    setLastOutcomeBanner(labelMap[resolution]);
    setActiveOffer(null);
    setAutoActionSecLeft(null);
  };

  // Offer window countdown (10s)
  useEffect(() => {
    if (!activeOffer) return;

    const timer = window.setInterval(() => {
      setOfferRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeOffer]);

  useEffect(() => {
    if (activeOffer && offerRemainingSec === 0) {
      finalizeOffer('ignored_ring');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offerRemainingSec, activeOffer]);

  // Auto-action delay countdown
  useEffect(() => {
    if (!activeOffer || !shouldRunAutoAction) {
      setAutoActionSecLeft(null);
      return;
    }

    const totalMs = Math.max(400, config.automation.autoActionDelaySec * 1000);
    const startTime = Date.now();
    setAutoActionSecLeft(Number((totalMs / 1000).toFixed(1)));

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const leftMs = Math.max(0, totalMs - elapsed);
      setAutoActionSecLeft(Number((leftMs / 1000).toFixed(1)));
      if (leftMs <= 0) {
        window.clearInterval(interval);
        finalizeOffer(shouldRunAutoAction);
      }
    }, 100);

    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOffer?.id, shouldRunAutoAction, config.automation.autoActionDelaySec]);

  // Auto-ring loop when enabled
  useEffect(() => {
    if (!autoRingEnabled) return;
    if (activeOffer) return;

    const timeout = window.setTimeout(() => {
      const platform = screenPlatform === 'auto' ? undefined : screenPlatform;
      triggerOffer(generateRandomRideOffer(platform, vehicleType));
    }, 2600);

    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRingEnabled, activeOffer, screenPlatform, vehicleType]);

  const handleSpawnRandom = () => {
    const platform = screenPlatform === 'auto' ? undefined : screenPlatform;
    triggerOffer(generateRandomRideOffer(platform, vehicleType));
  };

  const verdictStyle = useMemo(() => {
    if (!evaluation) {
      return {
        border: 'border-slate-700',
        headerBg: 'bg-slate-800/90',
        accentText: 'text-slate-200',
        label: 'Aguardando',
      };
    }
    if (evaluation.verdict === 'good') {
      return {
        border: 'border-emerald-500/60',
        headerBg: 'bg-emerald-500/15',
        accentText: 'text-emerald-400',
        label: 'CORRIDA BOA · ACEITAR',
      };
    }
    if (evaluation.verdict === 'borderline') {
      return {
        border: 'border-amber-500/60',
        headerBg: 'bg-amber-500/15',
        accentText: 'text-amber-300',
        label: 'NO LIMITE · AVALIAR',
      };
    }
    return {
      border: 'border-rose-500/60',
      headerBg: 'bg-rose-500/15',
      accentText: 'text-rose-400',
      label: 'CORRIDA RUIM · EVITAR',
    };
  }, [evaluation]);

  const currentScreenApp: AppPlatform =
    activeOffer?.platform ?? (screenPlatform === '99' ? '99' : 'uber');

  return (
    <div className="flex flex-col gap-4">
      {/* Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#131922] p-3.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleAssistant}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
              config.automation.assistantEnabled
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Layers className="h-4 w-4" />
            {config.automation.assistantEnabled
              ? 'Assistente Ativo'
              : 'Assistente Pausado'}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={
              config.automation.soundEnabled
                ? 'Silenciar alertas sonoros'
                : 'Ativar alertas sonoros'
            }
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 bg-[#19222E] text-slate-200 hover:bg-slate-800 transition-colors"
          >
            {config.automation.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-500" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-[#0B0F14] p-1 border border-white/10">
          {(
            [
              { id: 'auto', label: 'Uber + 99' },
              { id: 'uber', label: 'Uber' },
              { id: '99', label: '99' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScreenPlatform(item.id)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                screenPlatform === item.id
                  ? 'bg-[#1D2633] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Mobile Screen Frame */}
      <div className="relative mx-auto w-full max-w-[410px] overflow-hidden rounded-[28px] border border-white/15 bg-[#090D12] shadow-2xl">
        {/* Simulated Android Status Bar */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0D1219] px-5 py-2.5 text-xs text-slate-300">
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span>19:42</span>
            <span aria-hidden="true">·</span>
            <span className="font-sans font-medium text-slate-200">
              {currentScreenApp === 'uber' ? 'Uber Driver' : '99 Motorista'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-400 font-mono tabular-nums">
            <span>4G+</span>
            <span aria-hidden="true">·</span>
            <span>84%</span>
          </div>
        </div>

        {/* Simulated Map Canvas */}
        <div className="relative h-[570px] w-full overflow-hidden bg-[#0E141D]">
          {/* Vector Urban Map Grid */}
          <svg
            viewBox="0 0 400 580"
            className="absolute inset-0 h-full w-full opacity-45"
            aria-hidden="true"
          >
            <rect width="400" height="580" fill="#0E141D" />
            {/* Arterial roads */}
            <path
              d="M-20 95 L420 130 M-20 230 L420 195 M-20 365 L420 405 M65 -10 L105 590 M210 -10 L185 590 M320 -10 L355 590"
              stroke="#1E293B"
              strokeWidth="8"
              fill="none"
            />
            <path
              d="M35 160 L380 160 M20 295 L395 275 M140 20 L140 560 M268 10 L268 570"
              stroke="#17202D"
              strokeWidth="4"
              fill="none"
            />
            {/* Highlighted route when ride rings */}
            {activeOffer && (
              <>
                <path
                  d="M195 260 Q 245 205 280 155"
                  stroke="#38BDF8"
                  strokeWidth="4"
                  strokeDasharray="6 5"
                  fill="none"
                />
                <path
                  d="M280 155 Q 240 95 145 78"
                  stroke={
                    activeOffer.platform === 'uber' ? '#3B82F6' : '#FACC15'
                  }
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="195" cy="260" r="8" fill="#38BDF8" />
                <circle cx="280" cy="155" r="7" fill="#10B981" />
                <circle cx="145" cy="78" r="7" fill="#F43F5E" />
              </>
            )}
          </svg>

          {/* Driver Idle Map Top Header inside Uber/99 */}
          <div className="relative z-10 flex items-center justify-between px-4 pt-3">
            <div className="rounded-xl border border-white/10 bg-[#0B0F14]/90 px-3.5 py-2 backdrop-blur-md">
              <div className="text-[11px] text-slate-400">
                App em primeiro plano
              </div>
              <div className="text-sm font-semibold text-white">
                {currentScreenApp === 'uber'
                  ? 'Uber · Online'
                  : '99 Motorista · Online'}
              </div>
            </div>

            {/* Floating Assistant Bubble (Always accessible on top) */}
            <button
              type="button"
              onClick={() => setOverlayExpanded((prev) => !prev)}
              className={`min-h-[44px] rounded-2xl border px-3.5 py-2 text-xs font-semibold shadow-lg backdrop-blur-md transition-transform active:scale-95 flex items-center gap-2 ${
                config.automation.assistantEnabled
                  ? 'border-emerald-400/50 bg-[#101820]/95 text-emerald-300'
                  : 'border-white/15 bg-[#101820]/95 text-slate-400'
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>RotaCerta</span>
              {overlayExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {/* Floating RotaCerta Overlay Window (Overlaps Uber / 99) */}
          <AnimatePresence>
            {config.automation.assistantEnabled &&
              config.automation.overlayVisible &&
              overlayExpanded &&
              activeOffer &&
              evaluation && (
                <motion.div
                  key={`overlay-${activeOffer.id}`}
                  initial={{ opacity: 0, y: -14, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.97 }}
                  transition={{ duration: 0.18 }}
                  className={`relative z-20 mx-3 mt-3 rounded-2xl border ${verdictStyle.border} bg-[#0D131B]/95 p-3.5 shadow-2xl backdrop-blur-md`}
                >
                  {/* Overlay Header */}
                  <div
                    className={`flex items-center justify-between rounded-xl px-3 py-2 ${verdictStyle.headerBg}`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-bold tracking-wide ${verdictStyle.accentText}`}
                      >
                        {verdictStyle.label}
                      </span>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-300">
                      {activeOffer.platform === 'uber' ? 'Uber' : '99'} ·{' '}
                      {activeOffer.category}
                    </span>
                  </div>

                  {!isPlatformMonitored ? (
                    <div className="mt-2.5 text-xs text-amber-300">
                      Monitoramento de{' '}
                      {activeOffer.platform === 'uber' ? 'Uber' : '99'} está
                      desativado nas suas regras.
                    </div>
                  ) : (
                    <>
                      {/* Key Numbers Row */}
                      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-[#151E29] px-2 py-2">
                          <div className="text-[11px] text-slate-400">
                            R$ / km total
                          </div>
                          <div
                            className={`mt-0.5 text-base font-bold font-mono tabular-nums ${verdictStyle.accentText}`}
                          >
                            {formatBRL(evaluation.grossPerKmTotal)}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#151E29] px-2 py-2">
                          <div className="text-[11px] text-slate-400">
                            Lucro líquido
                          </div>
                          <div className="mt-0.5 text-base font-bold font-mono tabular-nums text-white">
                            {formatBRL(evaluation.netProfit)}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#151E29] px-2 py-2">
                          <div className="text-[11px] text-slate-400">
                            Ganho / hora
                          </div>
                          <div className="mt-0.5 text-base font-bold font-mono tabular-nums text-slate-100">
                            {formatBRL(evaluation.netPerHour)}
                          </div>
                        </div>
                      </div>

                      {/* KM + Cost Breakdown */}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-white/10 pt-2.5 text-xs text-slate-300">
                        <span className="font-mono tabular-nums">
                          Busca {formatKm(activeOffer.pickupKm)} + Viagem{' '}
                          {formatKm(activeOffer.tripKm)} ={' '}
                          <strong className="text-white">
                            {formatKm(evaluation.totalKm)}
                          </strong>
                        </span>
                        <span className="font-mono tabular-nums text-rose-300">
                          Custo -{formatBRL(evaluation.totalOperationalCost)}
                        </span>
                      </div>

                      {/* Driver & Passenger Assessment */}
                      <div className="mt-2 space-y-1 text-xs leading-relaxed">
                        <p className="text-slate-200">
                          <strong className="text-white">
                            {vehicleType === 'moto' ? 'Piloto:' : 'Motorista:'}
                          </strong>{' '}
                          {evaluation.driverSummary}
                        </p>
                        <p className="text-slate-400">
                          <strong className="text-slate-300">Cliente:</strong>{' '}
                          {evaluation.passengerPerspective}
                        </p>
                      </div>

                      {/* Automation Execution Banner */}
                      {shouldRunAutoAction && autoActionSecLeft !== null ? (
                        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2">
                          <span className="text-xs font-medium text-slate-100 font-mono tabular-nums">
                            {shouldRunAutoAction === 'accepted_auto'
                              ? `Aceitando em ${autoActionSecLeft.toFixed(1)}s...`
                              : `Recusando em ${autoActionSecLeft.toFixed(1)}s...`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setAutoActionCancelled(true)}
                            className="min-h-[36px] rounded-lg bg-slate-800 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-700 transition-colors"
                          >
                            Cancelar ação
                          </button>
                        </div>
                      ) : (
                        <div className="mt-2.5 text-xs text-slate-400">
                          {autoActionCancelled
                            ? 'Automação cancelada pelo motorista. Decida na tela abaixo.'
                            : evaluation.recommendedAction === 'let_ring'
                              ? 'Regra configurada: deixar tocar sem aceitar automaticamente.'
                              : 'Modo destaque ativo: revise os valores antes de tocar.'}
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              )}
          </AnimatePresence>

          {/* Simulated Native Uber or 99 Incoming Ride Card */}
          <AnimatePresence>
            {activeOffer ? (
              <motion.div
                key={activeOffer.id}
                initial={{ opacity: 0, y: 80 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 80 }}
                transition={{ duration: 0.2 }}
                className={`absolute inset-x-3 bottom-3 z-10 rounded-2xl border p-4 shadow-2xl ${
                  activeOffer.platform === 'uber'
                    ? 'border-white/15 bg-[#10141A] text-white'
                    : 'border-amber-400/35 bg-[#191711] text-white'
                }`}
              >
                {/* Offer Countdown Bar */}
                <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all duration-1000 linear ${
                      activeOffer.platform === 'uber'
                        ? 'bg-sky-400'
                        : 'bg-amber-400'
                    }`}
                    style={{ width: `${(offerRemainingSec / 10) * 100}%` }}
                  />
                </div>

                {/* App Header + Fare */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <span className="font-bold">
                        {activeOffer.platform === 'uber'
                          ? activeOffer.category
                          : activeOffer.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {activeOffer.passengerRating.toFixed(2)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeOffer.paymentMethod}</span>
                      {activeOffer.surgeMultiplier && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-amber-300 font-mono tabular-nums">
                            {activeOffer.surgeMultiplier.toFixed(1)}x
                          </span>
                        </>
                      )}
                    </div>
                    <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums tracking-tight">
                      {formatBRL(activeOffer.fare)}
                    </div>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <div className="text-xs text-slate-400">Expira em</div>
                    <div className="text-sm font-bold text-slate-200">
                      {offerRemainingSec}s
                    </div>
                  </div>
                </div>

                {/* Pickup & Trip Segments */}
                <div className="mt-3 space-y-2 border-t border-white/10 pt-3 text-xs">
                  <div className="flex items-start gap-2.5">
                    <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-100 font-mono tabular-nums">
                        {activeOffer.pickupMinutes} min (
                        {formatKm(activeOffer.pickupKm)}) até embarque
                      </div>
                      <div className="truncate text-slate-400">
                        {activeOffer.pickupAddress}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-100 font-mono tabular-nums">
                        Viagem de {activeOffer.tripMinutes} min (
                        {formatKm(activeOffer.tripKm)})
                      </div>
                      <div className="truncate text-slate-400">
                        {activeOffer.destinationAddress}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Native Accept / Decline Buttons */}
                <div className="mt-3.5 grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => finalizeOffer('declined_manual')}
                    aria-label="Recusar corrida"
                    className="col-span-1 min-h-[46px] flex items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-rose-500/20 hover:text-rose-200 transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => finalizeOffer('accepted_manual')}
                    className={`col-span-3 min-h-[46px] flex items-center justify-center gap-2 rounded-xl font-bold text-sm transition-transform active:scale-[0.98] ${
                      activeOffer.platform === 'uber'
                        ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                        : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                    Aceitar Corrida
                  </button>
                </div>
              </motion.div>
            ) : (
              <div className="absolute inset-x-4 bottom-6 z-10 rounded-2xl border border-white/10 bg-[#0D131B]/95 p-4 text-center backdrop-blur-md">
                {lastOutcomeBanner ? (
                  <p className="text-sm font-medium text-slate-100">
                    {lastOutcomeBanner}
                  </p>
                ) : (
                  <p className="text-sm text-slate-300">
                    Aguardando próxima solicitação de corrida na Uber ou 99.
                  </p>
                )}
                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleSpawnRandom}
                    className="min-h-[44px] rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition-colors"
                  >
                    Tocar Nova Corrida
                  </button>
                </div>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Scenario Triggers & Loop Controls */}
      <div className="rounded-2xl border border-white/10 bg-[#131922] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Testar Corridas na Tela
            </h3>
            <p className="text-xs text-slate-400">
              Simule ofertas da Uber e 99 para ver a leitura e a sobreposição em
              ação.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSpawnRandom}
              className="min-h-[44px] flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Corrida Aleatória
            </button>
            <button
              type="button"
              onClick={() => setAutoRingEnabled((prev) => !prev)}
              className={`min-h-[44px] flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                autoRingEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-[#1B2430] text-slate-300 border border-white/10 hover:text-white'
              }`}
            >
              {autoRingEnabled ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Pausar Loop
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Toque Automático
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {scenarios.map((scenario) => (
            <button
              key={scenario.key}
              type="button"
              onClick={() =>
                triggerOffer({
                  ...scenario.offer,
                  id: `ride_${scenario.key}_${Date.now()}`,
                  createdAt: Date.now(),
                })
              }
              className="min-h-[48px] rounded-xl border border-white/10 bg-[#18202B] px-3 py-2.5 text-left hover:border-emerald-400/40 hover:bg-[#1E2836] transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white">
                <span className="truncate">{scenario.label}</span>
                <span className="font-mono tabular-nums text-emerald-400 shrink-0">
                  {formatBRL(scenario.offer.fare)}
                </span>
              </div>
              <div className="mt-0.5 truncate text-[11px] text-slate-400">
                {scenario.offer.platform === 'uber' ? 'Uber' : '99'} ·{' '}
                {scenario.description}
              </div>
            </button>
          ))}
        </div>

        {/* Current Rule Summary Line */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/10 pt-3 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            Meta:{' '}
            <strong className="font-mono tabular-nums text-slate-200">
              {formatBRL(config.rules.minPerKmTotal)}/km
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Boa:{' '}
            <strong className="text-emerald-400">
              {config.automation.goodAction === 'auto_accept'
                ? 'Aceita automático'
                : 'Apenas destaca'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Ban className="h-3.5 w-3.5 text-slate-400" />
            Ruim:{' '}
            <strong className="text-rose-400">
              {config.automation.badAction === 'auto_decline'
                ? 'Recusa automático'
                : config.automation.badAction === 'let_ring'
                  ? 'Deixa tocar'
                  : 'Oculta cartão'}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
};
