import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ClipboardPaste, Calculator } from 'lucide-react';
import { AppPlatform, DriverConfig, RideOffer } from '../types/ride';
import {
  evaluateRide,
  formatBRL,
  formatKm,
  parseRideOfferText,
} from '../utils/rideEvaluator';

interface QuickAnalyzerProps {
  config: DriverConfig;
  onSendToSimulator: (offer: RideOffer) => void;
}

export const QuickAnalyzer: React.FC<QuickAnalyzerProps> = ({
  config,
  onSendToSimulator,
}) => {
  const isMoto = (config.vehicle.vehicleType ?? 'carro') === 'moto';

  const [rawText, setRawText] = useState(
    'UberX R$ 22,40 · 1,4 km (4 min) · 9,8 km (21 min) · 4.89'
  );
  const [platform, setPlatform] = useState<AppPlatform>('uber');
  const [categoryOverride, setCategoryOverride] = useState<string | undefined>(
    undefined
  );
  const [fare, setFare] = useState(22.4);
  const [pickupKm, setPickupKm] = useState(1.4);
  const [pickupMinutes, setPickupMinutes] = useState(4);
  const [tripKm, setTripKm] = useState(9.8);
  const [tripMinutes, setTripMinutes] = useState(21);
  const [passengerRating, setPassengerRating] = useState(4.89);

  const handleParseText = (text: string) => {
    setRawText(text);
    const parsed = parseRideOfferText(text);
    if (parsed.platform) setPlatform(parsed.platform);
    setCategoryOverride(parsed.category);
    if (parsed.fare !== undefined) setFare(parsed.fare);
    if (parsed.pickupKm !== undefined) setPickupKm(parsed.pickupKm);
    if (parsed.pickupMinutes !== undefined)
      setPickupMinutes(parsed.pickupMinutes);
    if (parsed.tripKm !== undefined) setTripKm(parsed.tripKm);
    if (parsed.tripMinutes !== undefined) setTripMinutes(parsed.tripMinutes);
    if (parsed.passengerRating !== undefined)
      setPassengerRating(parsed.passengerRating);
  };

  useEffect(() => {
    if (isMoto) {
      handleParseText(
        'Uber Moto R$ 13,50 · 0,9 km (2 min) · 6,4 km (11 min) · 4.91'
      );
    } else {
      handleParseText(
        'UberX R$ 22,40 · 1,4 km (4 min) · 9,8 km (21 min) · 4.89'
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMoto]);

  const draftOffer: RideOffer = useMemo(
    () => ({
      id: `manual_${Date.now()}`,
      platform,
      category:
        categoryOverride ??
        (isMoto
          ? platform === 'uber'
            ? 'Uber Moto'
            : '99Moto'
          : platform === 'uber'
            ? 'UberX'
            : '99Pop'),
      fare,
      pickupKm,
      pickupMinutes,
      tripKm,
      tripMinutes,
      passengerName: 'Simulação Manual',
      passengerRating,
      pickupAddress: 'Ponto de embarque informado',
      destinationAddress: 'Destino informado',
      paymentMethod: 'Cartão',
      createdAt: Date.now(),
    }),
    [
      platform,
      categoryOverride,
      isMoto,
      fare,
      pickupKm,
      pickupMinutes,
      tripKm,
      tripMinutes,
      passengerRating,
    ]
  );

  const evaluation = useMemo(
    () => evaluateRide(draftOffer, config),
    [draftOffer, config]
  );

  const verdictBadge =
    evaluation.verdict === 'good'
      ? {
          text: 'Corrida Boa para Aceitar',
          classes: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
        }
      : evaluation.verdict === 'borderline'
        ? {
            text: 'Corrida no Limite',
            classes: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
          }
        : {
            text: 'Corrida Ruim — Evitar',
            classes: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
          };

  const examples = isMoto
    ? [
        'Uber Moto R$ 14,80 · 0,8 km (2 min) · 6,5 km (11 min) · 4.93',
        '99Moto R$ 8,90 · 3,6 km (8 min) · 5,9 km (11 min) · 4.62',
        'Uber Flash Moto R$ 19,50 · 1,4 km (3 min) · 9,2 km (15 min) · 4.95',
      ]
    : [
        'UberX R$ 28,00 · 1,2 km (4 min) · 10,5 km (21 min) · 4.93',
        '99Pop R$ 14,50 · 4,1 km (11 min) · 6,8 km (17 min) · 4.61',
        'Comfort R$ 46,00 · 1,8 km (5 min) · 16,2 km (29 min) · 4.96',
      ];

  return (
    <div className="space-y-5">
      {/* Text Reader Box */}
      <div className="rounded-2xl border border-white/10 bg-[#131922] p-4 sm:p-5">
        <div className="flex items-center gap-2 text-white">
          <ClipboardPaste className="h-5 w-5 text-emerald-400" />
          <h2 className="text-base font-bold">
            Leitor Rápido de Oferta ({isMoto ? 'Uber Moto / 99Moto' : 'Uber / 99'})
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Cole o texto capturado da notificação ou cartão da corrida para extrair
          valor, quilometragem de busca, trajeto e nota automaticamente.
        </p>

        <textarea
          rows={2}
          value={rawText}
          onChange={(e) => handleParseText(e.target.value)}
          placeholder={
            isMoto
              ? 'Ex: 99Moto R$ 12,40 · 1,5 km (3 min) · 6,2 km (10 min) · 4.82'
              : 'Ex: 99Pop R$ 18,90 · 3,2 km (9 min) · 7,5 km (16 min) · 4.72'
          }
          className="mt-3 w-full rounded-xl border border-white/10 bg-[#0B0F14] p-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap gap-2">
          {examples.map((sample, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleParseText(sample)}
              className="min-h-[36px] rounded-lg border border-white/10 bg-[#19222E] px-3 py-1.5 text-xs text-slate-300 hover:text-white transition-colors"
            >
              Exemplo {idx + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Adjustable Inputs + Live Result */}
      <div className="rounded-2xl border border-white/10 bg-[#131922] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-white">
            <Calculator className="h-5 w-5 text-emerald-400" />
            <h3 className="text-base font-bold">Ajuste Fino da Corrida</h3>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-[#0B0F14] p-1 border border-white/10">
            {(['uber', '99'] as const).map((app) => (
              <button
                key={app}
                type="button"
                onClick={() => {
                  setPlatform(app);
                  setCategoryOverride(undefined);
                }}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  platform === app
                    ? 'bg-[#1D2633] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {app === 'uber'
                  ? isMoto
                    ? 'Uber Moto'
                    : 'Uber'
                  : isMoto
                    ? '99Moto'
                    : '99'}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-xs text-slate-400">Valor da corrida (R$)</span>
            <input
              type="number"
              step={0.5}
              min={1}
              value={fare}
              onChange={(e) => setFare(Math.max(0, Number(e.target.value)))}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs text-slate-400">Busca cliente (km)</span>
            <input
              type="number"
              step={0.1}
              min={0}
              value={pickupKm}
              onChange={(e) => setPickupKm(Math.max(0, Number(e.target.value)))}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs text-slate-400">Tempo busca (min)</span>
            <input
              type="number"
              step={1}
              min={1}
              value={pickupMinutes}
              onChange={(e) =>
                setPickupMinutes(Math.max(1, Number(e.target.value)))
              }
              className="mt-1 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs text-slate-400">Trajeto viagem (km)</span>
            <input
              type="number"
              step={0.1}
              min={0.2}
              value={tripKm}
              onChange={(e) => setTripKm(Math.max(0.2, Number(e.target.value)))}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs text-slate-400">Tempo viagem (min)</span>
            <input
              type="number"
              step={1}
              min={1}
              value={tripMinutes}
              onChange={(e) =>
                setTripMinutes(Math.max(1, Number(e.target.value)))
              }
              className="mt-1 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs text-slate-400">Nota passageiro</span>
            <input
              type="number"
              step={0.05}
              min={3.5}
              max={5}
              value={passengerRating}
              onChange={(e) =>
                setPassengerRating(
                  Math.min(5, Math.max(3, Number(e.target.value)))
                )
              }
              className="mt-1 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>
        </div>

        {/* Result Box */}
        <div className={`mt-5 rounded-2xl border p-4 ${verdictBadge.classes}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold">{verdictBadge.text}</span>
            <span className="text-xs font-mono tabular-nums">
              Total rodado: {formatKm(evaluation.totalKm)} (
              {evaluation.totalMinutes} min)
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <div className="text-[11px] opacity-80">R$/km Total</div>
              <div className="text-lg font-bold font-mono tabular-nums">
                {formatBRL(evaluation.grossPerKmTotal)}
              </div>
            </div>
            <div>
              <div className="text-[11px] opacity-80">Só da viagem</div>
              <div className="text-lg font-bold font-mono tabular-nums">
                {formatBRL(evaluation.grossPerKmTripOnly)}
              </div>
            </div>
            <div>
              <div className="text-[11px] opacity-80">
                Custos {isMoto ? 'da moto' : 'do carro'}
              </div>
              <div className="text-lg font-bold font-mono tabular-nums">
                -{formatBRL(evaluation.totalOperationalCost)}
              </div>
            </div>
            <div>
              <div className="text-[11px] opacity-80">Lucro Líquido</div>
              <div className="text-lg font-bold font-mono tabular-nums">
                {formatBRL(evaluation.netProfit)}
              </div>
            </div>
          </div>

          <ul className="mt-3 space-y-1 border-t border-white/10 pt-2.5 text-xs">
            {evaluation.reasons.map((reason, idx) => (
              <li key={idx}>· {reason}</li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          onClick={() => onSendToSimulator(draftOffer)}
          className="mt-4 w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
        >
          Ver esta corrida na Sobreposição
          <ArrowUpRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
