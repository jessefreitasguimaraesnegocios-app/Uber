import React, { useState } from 'react';
import { CheckCircle2, Download, Layers, Smartphone } from 'lucide-react';
import { DriverConfig } from '../types/ride';

interface MobileOverlayGuideProps {
  config: DriverConfig;
  onImportConfig: (config: DriverConfig) => void;
}

export const MobileOverlayGuide: React.FC<MobileOverlayGuideProps> = ({
  config,
  onImportConfig,
}) => {
  const [permissions, setPermissions] = useState({
    drawOverApps: true,
    accessibilityService: true,
    batteryUnrestricted: false,
    notificationAccess: true,
  });
  const [exportSuccess, setExportSuccess] = useState(false);

  const togglePermission = (key: keyof typeof permissions) => {
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleExportRules = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rotacerta-regras-motorista.json';
    a.click();
    URL.revokeObjectURL(url);
    setExportSuccess(true);
    setTimeout(() => setExportSuccess(false), 3000);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as DriverConfig;
        if (parsed?.vehicle && parsed?.rules && parsed?.automation) {
          onImportConfig(parsed);
        }
      } catch {
        // Ignore invalid JSON file
      }
    };
    reader.readAsText(file);
  };

  const permissionItems = [
    {
      key: 'drawOverApps' as const,
      title: 'Exibir sobre outros apps (Sobreposição)',
      desc: 'Permite que o painel flutuante do RotaCerta apareça em cima da tela da Uber e da 99 assim que a corrida tocar.',
    },
    {
      key: 'accessibilityService' as const,
      title: 'Leitura de tela (Serviço de Acessibilidade)',
      desc: 'Lê automaticamente o valor em R$, quilometragem de busca, distância total, tempo e nota do passageiro sem precisar digitar nada.',
    },
    {
      key: 'notificationAccess' as const,
      title: 'Acesso a notificações e toque automático',
      desc: 'Executa a ação que você configurou: aceitar na hora quando a corrida é boa, ou recusar / deixar tocar quando é ruim.',
    },
    {
      key: 'batteryUnrestricted' as const,
      title: 'Bateria sem restrições em segundo plano',
      desc: 'Evita que o Android encerre o assistente enquanto você dirige com Waze, Google Maps, Uber e 99 abertos.',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-[#131922] p-4 sm:p-5">
        <div className="flex items-center gap-2.5 text-white">
          <Layers className="h-5 w-5 text-emerald-400" />
          <h2 className="text-base font-bold">
            Como funciona a Sobreposição no Celular
          </h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          Para operar como um assistente em cima da Uber e da 99 no Android, o
          aplicativo utiliza quatro permissões padrão do sistema. Marque abaixo o
          que você deseja habilitar no perfil do aparelho:
        </p>

        <div className="mt-4 divide-y divide-white/10">
          {permissionItems.map((item) => {
            const active = permissions[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => togglePermission(item.key)}
                className="flex w-full min-h-[60px] items-start justify-between gap-4 py-3.5 text-left transition-colors hover:bg-white/[0.02]"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-white">
                    {item.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {item.desc}
                  </div>
                </div>
                <span
                  className={`mt-1 inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${
                    active ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full bg-white transition-transform ${
                      active ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Backup / Export Profile */}
      <div className="rounded-2xl border border-white/10 bg-[#131922] p-4 sm:p-5">
        <div className="flex items-center gap-2.5 text-white">
          <Smartphone className="h-5 w-5 text-emerald-400" />
          <h3 className="text-base font-bold">
            Salvar e Transferir Regras do Carro
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Exporte seu perfil completo (dados do carro, odômetro, km/L e metas)
          para usar em outro celular ou manter um backup.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportRules}
            className="min-h-[44px] flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
          >
            <Download className="h-4 w-4" />
            Exportar Regras (JSON)
          </button>

          <label className="min-h-[44px] flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-[#19222E] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors">
            Importar Backup
            <input
              type="file"
              accept="application/json"
              onChange={handleFileImport}
              className="hidden"
            />
          </label>

          {exportSuccess && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              Arquivo exportado
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
