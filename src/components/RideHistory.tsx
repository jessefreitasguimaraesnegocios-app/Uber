import React, { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { RideLogEntry } from '../types/ride';
import { formatBRL, formatKm } from '../utils/rideEvaluator';

interface RideHistoryProps {
  logs: RideLogEntry[];
  onClearHistory: () => void;
}

type HistoryFilter = 'all' | 'accepted' | 'declined' | 'uber' | '99';

export const RideHistory: React.FC<RideHistoryProps> = ({
  logs,
  onClearHistory,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const stats = useMemo(() => {
    const accepted = logs.filter(
      (l) =>
        l.resolution === 'accepted_auto' || l.resolution === 'accepted_manual'
    );
    const avoided = logs.filter(
      (l) =>
        l.resolution === 'declined_auto' ||
        l.resolution === 'declined_manual' ||
        l.resolution === 'ignored_ring'
    );

    const grossAccepted = accepted.reduce((sum, l) => sum + l.offer.fare, 0);
    const netAccepted = accepted.reduce(
      (sum, l) => sum + l.evaluation.netProfit,
      0
    );
    const kmAccepted = accepted.reduce(
      (sum, l) => sum + l.evaluation.totalKm,
      0
    );
    const avoidedKm = avoided.reduce(
      (sum, l) => sum + l.evaluation.totalKm,
      0
    );
    const avgPerKm = kmAccepted > 0 ? grossAccepted / kmAccepted : 0;

    return {
      acceptedCount: accepted.length,
      avoidedCount: avoided.length,
      grossAccepted,
      netAccepted,
      kmAccepted,
      avoidedKm,
      avgPerKm,
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((entry) => {
      if (filter === 'accepted') {
        return (
          entry.resolution === 'accepted_auto' ||
          entry.resolution === 'accepted_manual'
        );
      }
      if (filter === 'declined') {
        return (
          entry.resolution === 'declined_auto' ||
          entry.resolution === 'declined_manual' ||
          entry.resolution === 'ignored_ring'
        );
      }
      if (filter === 'uber' || filter === '99') {
        return entry.offer.platform === filter;
      }
      return true;
    });
  }, [logs, filter]);

  const resolutionLabel = (res: RideLogEntry['resolution']) => {
    switch (res) {
      case 'accepted_auto':
        return { text: 'Aceita automático', color: 'text-emerald-400' };
      case 'accepted_manual':
        return { text: 'Aceita manual', color: 'text-emerald-300' };
      case 'declined_auto':
        return { text: 'Recusada automático', color: 'text-rose-400' };
      case 'declined_manual':
        return { text: 'Recusada manual', color: 'text-rose-300' };
      case 'ignored_ring':
        return { text: 'Deixada tocar', color: 'text-amber-300' };
    }
  };

  return (
    <div className="space-y-5">
      {/* Shift Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#131922] p-4">
          <div className="text-xs text-slate-400">Lucro Líquido</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-400">
            {formatBRL(stats.netAccepted)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            Bruto {formatBRL(stats.grossAccepted)}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#131922] p-4">
          <div className="text-xs text-slate-400">Média por KM</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-white">
            {formatBRL(stats.avgPerKm)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            {formatKm(stats.kmAccepted)} rodados
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#131922] p-4">
          <div className="text-xs text-slate-400">Corridas Aceitas</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-white">
            {stats.acceptedCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Filtradas com lucro
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#131922] p-4">
          <div className="text-xs text-slate-400">Ruins Evitadas</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-rose-400">
            {stats.avoidedCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            {formatKm(stats.avoidedKm)} poupados
          </div>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="rounded-2xl border border-white/10 bg-[#131922] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#0B0F14] p-1 border border-white/10">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'accepted', label: 'Aceitas' },
                { id: 'declined', label: 'Evitadas' },
                { id: 'uber', label: 'Uber' },
                { id: '99', label: '99' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-[#1D2633] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {logs.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="min-h-[40px] flex items-center gap-1.5 rounded-xl border border-white/10 px-3 text-xs text-slate-400 hover:text-rose-300 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpar histórico
            </button>
          )}
        </div>

        {/* List */}
        {filteredLogs.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            Nenhuma corrida registrada neste filtro ainda. Toque uma corrida no
            simulador para ver o registro automático aqui.
          </div>
        ) : (
          <div className="mt-4 divide-y divide-white/10">
            {filteredLogs.map((entry) => {
              const status = resolutionLabel(entry.resolution);
              return (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-white">
                        {entry.offer.platform === 'uber' ? 'Uber' : '99'} ·{' '}
                        {entry.offer.category}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span className={`font-semibold ${status.color}`}>
                        {status.text}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span className="text-slate-400 font-mono tabular-nums">
                        {new Date(entry.resolvedAt).toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs text-slate-400">
                      Busca {formatKm(entry.offer.pickupKm)} + Viagem{' '}
                      {formatKm(entry.offer.tripKm)} ({entry.evaluation.totalMinutes}{' '}
                      min) · {entry.offer.pickupAddress}
                    </div>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <div className="text-sm font-bold text-white">
                      {formatBRL(entry.offer.fare)}
                    </div>
                    <div className="text-xs text-slate-400">
                      {formatBRL(entry.evaluation.grossPerKmTotal)}/km · Líq.{' '}
                      {formatBRL(entry.evaluation.netProfit)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
