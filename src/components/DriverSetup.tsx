import React from 'react';
import { Bike, Car, Gauge, RotateCcw, ShieldCheck, Sliders } from 'lucide-react';
import {
  BadRideAction,
  BorderlineRideAction,
  DriverConfig,
  FuelType,
  GoodRideAction,
  VehicleType,
} from '../types/ride';
import {
  calculateCostPerKm,
  formatBRL,
  getDefaultSnapshot,
  getFuelUnitLabel,
  suggestMaintenancePerKm,
  switchVehicleType,
} from '../utils/rideEvaluator';

interface DriverSetupProps {
  config: DriverConfig;
  onChange: (updated: DriverConfig) => void;
}

export const DriverSetup: React.FC<DriverSetupProps> = ({
  config,
  onChange,
}) => {
  const vehicleType: VehicleType = config.vehicle.vehicleType ?? 'carro';
  const isMoto = vehicleType === 'moto';
  const costBreakdown = calculateCostPerKm(config);
  const fuelUnit = getFuelUnitLabel(config.vehicle.fuelType);
  const suggestedWear = suggestMaintenancePerKm(
    config.vehicle.odometerKm,
    vehicleType
  );

  const handleVehicleTypeSwitch = (nextType: VehicleType) => {
    onChange(switchVehicleType(config, nextType));
  };

  const handleResetActiveVehicleDefaults = () => {
    const fresh = getDefaultSnapshot(vehicleType);
    onChange({
      ...config,
      vehicle: fresh.vehicle,
      rules: fresh.rules,
      savedProfiles: {
        ...(config.savedProfiles ?? {}),
        [vehicleType]: fresh,
      },
    });
  };

  const updateVehicle = <K extends keyof DriverConfig['vehicle']>(
    key: K,
    value: DriverConfig['vehicle'][K]
  ) => {
    onChange({
      ...config,
      vehicle: {
        ...config.vehicle,
        [key]: value,
      },
    });
  };

  const updateRules = <K extends keyof DriverConfig['rules']>(
    key: K,
    value: DriverConfig['rules'][K]
  ) => {
    onChange({
      ...config,
      rules: {
        ...config.rules,
        [key]: value,
      },
    });
  };

  const updateAutomation = <K extends keyof DriverConfig['automation']>(
    key: K,
    value: DriverConfig['automation'][K]
  ) => {
    onChange({
      ...config,
      automation: {
        ...config.automation,
        [key]: value,
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <div className="rounded-2xl border border-white/10 bg-[#131922] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              Configuração Única do {isMoto ? 'Piloto' : 'Motorista'}
            </h2>
            <p className="text-xs text-slate-400">
              Alterne entre Carro e Moto sem perder suas configurações. Tudo é
              recalculado automaticamente.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetActiveVehicleDefaults}
            className="min-h-[44px] flex items-center gap-2 rounded-xl border border-white/10 bg-[#1B2430] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Recalcular padrão ({isMoto ? 'Moto' : 'Carro'})
          </button>
        </div>

        {/* Vehicle Type Selector: Carro vs Moto */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#0B0F14] p-1.5">
          <button
            type="button"
            onClick={() => handleVehicleTypeSwitch('carro')}
            className={`min-h-[46px] flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              !isMoto
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Car className="h-4 w-4" />
            Carro (UberX / 99Pop)
          </button>
          <button
            type="button"
            onClick={() => handleVehicleTypeSwitch('moto')}
            className={`min-h-[46px] flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              isMoto
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Bike className="h-4 w-4" />
            Moto (Uber Moto / 99Moto)
          </button>
        </div>

        {/* Live Vehicle Cost Metric */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-3">
          <div>
            <div className="text-xs text-slate-400">Custo de combustível</div>
            <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-white">
              {formatBRL(costBreakdown.fuelPerKm)}/km
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">
              {isMoto
                ? 'Óleo, relação e pneus'
                : 'Desgaste e manutenção'}
            </div>
            <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-white">
              {formatBRL(costBreakdown.maintenancePerKm)}/km
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">
              Custo real total {isMoto ? 'da moto' : 'do carro'}
            </div>
            <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-emerald-400">
              {formatBRL(costBreakdown.totalPerKm)}/km
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: Vehicle Details */}
      <section className="rounded-2xl border border-white/10 bg-[#131922] p-4 sm:p-5">
        <div className="flex items-center gap-2.5 text-white">
          {isMoto ? (
            <Bike className="h-5 w-5 text-emerald-400" />
          ) : (
            <Car className="h-5 w-5 text-emerald-400" />
          )}
          <h3 className="text-base font-bold">
            1. Informações {isMoto ? 'da Moto' : 'do Carro'}
          </h3>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Modelo e ano {isMoto ? 'da moto' : 'do veículo'}
            </span>
            <input
              type="text"
              value={config.vehicle.carModel}
              onChange={(e) => updateVehicle('carModel', e.target.value)}
              placeholder={
                isMoto ? 'Ex: Honda CG 160 Fan 2023' : 'Ex: HB20 1.0 2022'
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Combustível principal
            </span>
            <select
              value={config.vehicle.fuelType}
              onChange={(e) =>
                updateVehicle('fuelType', e.target.value as FuelType)
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="gasolina">Gasolina</option>
              <option value="etanol">Etanol</option>
              {!isMoto && <option value="gnv">GNV</option>}
              <option value="eletrico">Elétrico</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Quilometragem atual {isMoto ? 'da moto' : 'do carro'} (Odômetro km)
            </span>
            <input
              type="number"
              min={0}
              step={500}
              value={config.vehicle.odometerKm}
              onChange={(e) =>
                updateVehicle('odometerKm', Math.max(0, Number(e.target.value)))
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Consumo médio (km por {fuelUnit})
            </span>
            <input
              type="number"
              min={1}
              step={0.5}
              value={config.vehicle.kmPerLiter}
              onChange={(e) =>
                updateVehicle(
                  'kmPerLiter',
                  Math.max(0.5, Number(e.target.value))
                )
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Preço por {fuelUnit} (R$)
            </span>
            <input
              type="number"
              min={0.5}
              step={0.05}
              value={config.vehicle.fuelPrice}
              onChange={(e) =>
                updateVehicle(
                  'fuelPrice',
                  Math.max(0.1, Number(e.target.value))
                )
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">
                {isMoto
                  ? 'Óleo / relação / pneus (R$/km)'
                  : 'Manutenção / pneus / depreciação (R$/km)'}
              </span>
              <button
                type="button"
                onClick={() =>
                  updateVehicle(
                    'autoWearAdjustment',
                    !config.vehicle.autoWearAdjustment
                  )
                }
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
              >
                {config.vehicle.autoWearAdjustment
                  ? 'Automático pela km'
                  : 'Definir manual'}
              </button>
            </div>
            <input
              type="number"
              min={0}
              step={0.01}
              disabled={config.vehicle.autoWearAdjustment}
              value={
                config.vehicle.autoWearAdjustment
                  ? suggestedWear
                  : config.vehicle.maintenancePerKm
              }
              onChange={(e) =>
                updateVehicle(
                  'maintenancePerKm',
                  Math.max(0, Number(e.target.value))
                )
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm font-mono tabular-nums text-white disabled:opacity-60 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Profitability Thresholds */}
      <section className="rounded-2xl border border-white/10 bg-[#131922] p-4 sm:p-5">
        <div className="flex items-center gap-2.5 text-white">
          <Gauge className="h-5 w-5 text-emerald-400" />
          <h3 className="text-base font-bold">
            2. Critérios de Corrida Boa ({isMoto ? 'Moto' : 'Carro'})
          </h3>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Valor mínimo por KM total (R$/km)
            </span>
            <input
              type="number"
              min={0.5}
              step={0.05}
              value={config.rules.minPerKmTotal}
              onChange={(e) =>
                updateRules(
                  'minPerKmTotal',
                  Math.max(0.5, Number(e.target.value))
                )
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Valor mínimo da corrida (R$)
            </span>
            <input
              type="number"
              min={3}
              step={0.5}
              value={config.rules.minFare}
              onChange={(e) =>
                updateRules('minFare', Math.max(3, Number(e.target.value)))
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Distância máxima para buscar cliente (km)
            </span>
            <input
              type="number"
              min={0.5}
              step={0.1}
              value={config.rules.maxPickupKm}
              onChange={(e) =>
                updateRules(
                  'maxPickupKm',
                  Math.max(0.5, Number(e.target.value))
                )
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Nota mínima do passageiro
            </span>
            <input
              type="number"
              min={4.0}
              max={5.0}
              step={0.05}
              value={config.rules.minPassengerRating}
              onChange={(e) =>
                updateRules(
                  'minPassengerRating',
                  Math.min(5, Math.max(4, Number(e.target.value)))
                )
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Meta líquida por hora (R$/h)
            </span>
            <input
              type="number"
              min={10}
              step={2}
              value={config.rules.minNetPerHour}
              onChange={(e) =>
                updateRules(
                  'minNetPerHour',
                  Math.max(10, Number(e.target.value))
                )
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm font-mono tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <div>
            <span className="text-xs font-medium text-slate-300">
              Aplicativos monitorados
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  updateRules('monitorUber', !config.rules.monitorUber)
                }
                className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                  config.rules.monitorUber
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                    : 'border-white/10 bg-[#0B0F14] text-slate-500'
                }`}
              >
                {isMoto ? 'Uber Moto' : 'Uber'}{' '}
                {config.rules.monitorUber ? 'Ativo' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateRules('monitor99', !config.rules.monitor99)
                }
                className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                  config.rules.monitor99
                    ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                    : 'border-white/10 bg-[#0B0F14] text-slate-500'
                }`}
              >
                {isMoto ? '99Moto' : '99'}{' '}
                {config.rules.monitor99 ? 'Ativo' : 'Off'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Overlay & Automatic Actions */}
      <section className="rounded-2xl border border-white/10 bg-[#131922] p-4 sm:p-5">
        <div className="flex items-center gap-2.5 text-white">
          <Sliders className="h-5 w-5 text-emerald-400" />
          <h3 className="text-base font-bold">
            3. Ação Automática da Sobreposição
          </h3>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-emerald-400">
              Quando a corrida for BOA
            </span>
            <select
              value={config.automation.goodAction}
              onChange={(e) =>
                updateAutomation(
                  'goodAction',
                  e.target.value as GoodRideAction
                )
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="auto_accept">
                Aceitar automaticamente na tela
              </option>
              <option value="highlight_only">
                Apenas destacar em verde e avisar
              </option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-amber-300">
              Quando a corrida estiver NO LIMITE
            </span>
            <select
              value={config.automation.borderlineAction}
              onChange={(e) =>
                updateAutomation(
                  'borderlineAction',
                  e.target.value as BorderlineRideAction
                )
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="let_ring">
                Deixar tocar e aguardar sua decisão
              </option>
              <option value="auto_decline">Recusar automaticamente</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-rose-400">
              Quando a corrida for RUIM
            </span>
            <select
              value={config.automation.badAction}
              onChange={(e) =>
                updateAutomation('badAction', e.target.value as BadRideAction)
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0F14] px-3.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="auto_decline">Recusar automaticamente</option>
              <option value="let_ring">
                Apenas deixar tocar (não afeta taxa de recusa manual)
              </option>
              <option value="silent_dismiss">
                Ocultar cartão silenciosamente
              </option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Tempo de segurança antes do clique automático (
              <span className="font-mono tabular-nums text-white">
                {config.automation.autoActionDelaySec.toFixed(1)}s
              </span>
              )
            </span>
            <input
              type="range"
              min={0.5}
              max={3.0}
              step={0.1}
              value={config.automation.autoActionDelaySec}
              onChange={(e) =>
                updateAutomation(
                  'autoActionDelaySec',
                  Number(e.target.value)
                )
              }
              className="mt-3 w-full accent-emerald-500"
            />
          </label>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Se preferir não afetar sua taxa de aceitação automática na Uber ou
            99, escolha "Apenas deixar tocar" para corridas ruins.
          </span>
        </div>
      </section>
    </div>
  );
};
