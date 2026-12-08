import {
  DriverConfig,
  FuelType,
  RideEvaluation,
  RideOffer,
  RideVerdict,
  VehicleRuleSnapshot,
  VehicleType,
} from '../types/ride';

export const DEFAULT_CAR_SNAPSHOT: VehicleRuleSnapshot = {
  vehicle: {
    vehicleType: 'carro',
    carModel: 'Onix Plus 1.0 Turbo 2023',
    fuelType: 'gasolina',
    odometerKm: 48500,
    kmPerLiter: 11.4,
    fuelPrice: 5.89,
    maintenancePerKm: 0.22,
    autoWearAdjustment: true,
  },
  rules: {
    minPerKmTotal: 1.85,
    minFare: 8.5,
    maxPickupKm: 2.5,
    minPassengerRating: 4.75,
    minNetPerHour: 32.0,
    monitorUber: true,
    monitor99: true,
  },
};

export const DEFAULT_MOTO_SNAPSHOT: VehicleRuleSnapshot = {
  vehicle: {
    vehicleType: 'moto',
    carModel: 'Honda CG 160 Fan 2023',
    fuelType: 'gasolina',
    odometerKm: 31200,
    kmPerLiter: 36.0,
    fuelPrice: 5.89,
    maintenancePerKm: 0.11,
    autoWearAdjustment: true,
  },
  rules: {
    minPerKmTotal: 1.25,
    minFare: 5.5,
    maxPickupKm: 2.0,
    minPassengerRating: 4.7,
    minNetPerHour: 26.0,
    monitorUber: true,
    monitor99: true,
  },
};

export function getDefaultSnapshot(type: VehicleType): VehicleRuleSnapshot {
  const base =
    type === 'moto' ? DEFAULT_MOTO_SNAPSHOT : DEFAULT_CAR_SNAPSHOT;
  return {
    vehicle: { ...base.vehicle },
    rules: { ...base.rules },
  };
}

export const DEFAULT_DRIVER_CONFIG: DriverConfig = {
  vehicle: { ...DEFAULT_CAR_SNAPSHOT.vehicle },
  rules: { ...DEFAULT_CAR_SNAPSHOT.rules },
  automation: {
    assistantEnabled: true,
    overlayVisible: true,
    goodAction: 'auto_accept',
    borderlineAction: 'let_ring',
    badAction: 'auto_decline',
    autoActionDelaySec: 1.4,
    soundEnabled: true,
  },
  savedProfiles: {
    carro: getDefaultSnapshot('carro'),
    moto: getDefaultSnapshot('moto'),
  },
};

export function switchVehicleType(
  config: DriverConfig,
  targetType: VehicleType
): DriverConfig {
  const currentType: VehicleType = config.vehicle.vehicleType ?? 'carro';
  if (currentType === targetType) return config;

  const updatedProfiles: Partial<Record<VehicleType, VehicleRuleSnapshot>> = {
    ...(config.savedProfiles ?? {}),
    [currentType]: {
      vehicle: { ...config.vehicle },
      rules: { ...config.rules },
    },
  };

  const targetSnapshot =
    updatedProfiles[targetType] ?? getDefaultSnapshot(targetType);

  const nextMaintenance = targetSnapshot.vehicle.autoWearAdjustment
    ? suggestMaintenancePerKm(targetSnapshot.vehicle.odometerKm, targetType)
    : targetSnapshot.vehicle.maintenancePerKm;

  return {
    ...config,
    vehicle: {
      ...targetSnapshot.vehicle,
      vehicleType: targetType,
      maintenancePerKm: nextMaintenance,
    },
    rules: {
      ...targetSnapshot.rules,
    },
    savedProfiles: updatedProfiles,
  };
}

export function suggestMaintenancePerKm(
  odometerKm: number,
  vehicleType: VehicleType = 'carro'
): number {
  if (vehicleType === 'moto') {
    if (odometerKm < 20000) return 0.09;
    if (odometerKm < 50000) return 0.11;
    if (odometerKm < 90000) return 0.15;
    return 0.19;
  }

  if (odometerKm < 30000) return 0.16;
  if (odometerKm < 70000) return 0.22;
  if (odometerKm < 120000) return 0.28;
  return 0.35;
}

export function getFuelUnitLabel(fuelType: FuelType): string {
  switch (fuelType) {
    case 'gnv':
      return 'm³';
    case 'eletrico':
      return 'kWh';
    default:
      return 'L';
  }
}

export function calculateCostPerKm(config: DriverConfig): {
  fuelPerKm: number;
  maintenancePerKm: number;
  totalPerKm: number;
} {
  const vehicleType = config.vehicle.vehicleType ?? 'carro';
  const safeKmPerUnit = Math.max(config.vehicle.kmPerLiter, 0.5);
  const fuelPerKm = config.vehicle.fuelPrice / safeKmPerUnit;
  const maintenancePerKm = config.vehicle.autoWearAdjustment
    ? suggestMaintenancePerKm(config.vehicle.odometerKm, vehicleType)
    : Math.max(config.vehicle.maintenancePerKm, 0);

  return {
    fuelPerKm,
    maintenancePerKm,
    totalPerKm: fuelPerKm + maintenancePerKm,
  };
}

export function evaluateRide(
  offer: RideOffer,
  config: DriverConfig
): RideEvaluation {
  const totalKm = Math.max(offer.pickupKm + offer.tripKm, 0.1);
  const totalMinutes = Math.max(offer.pickupMinutes + offer.tripMinutes, 1);
  const safeTripKm = Math.max(offer.tripKm, 0.1);
  const isMoto = (config.vehicle.vehicleType ?? 'carro') === 'moto';

  const grossPerKmTotal = offer.fare / totalKm;
  const grossPerKmTripOnly = offer.fare / safeTripKm;

  const { fuelPerKm, maintenancePerKm } = calculateCostPerKm(config);
  const fuelCost = totalKm * fuelPerKm;
  const maintenanceCost = totalKm * maintenancePerKm;
  const totalOperationalCost = fuelCost + maintenanceCost;
  const netProfit = offer.fare - totalOperationalCost;
  const netPerKm = netProfit / totalKm;
  const netPerHour = (netProfit / totalMinutes) * 60;

  const reasons: string[] = [];
  let negativeSignals = 0;
  let borderlineSignals = 0;

  if (grossPerKmTotal >= config.rules.minPerKmTotal) {
    reasons.push(
      `R$ ${grossPerKmTotal.toFixed(2).replace('.', ',')}/km total acima da sua meta (R$ ${config.rules.minPerKmTotal.toFixed(2).replace('.', ',')}/km).`
    );
  } else if (grossPerKmTotal >= config.rules.minPerKmTotal * 0.88) {
    borderlineSignals += 1;
    reasons.push(
      `R$ ${grossPerKmTotal.toFixed(2).replace('.', ',')}/km total está próximo do limite mínimo.`
    );
  } else {
    negativeSignals += 2;
    reasons.push(
      `R$ ${grossPerKmTotal.toFixed(2).replace('.', ',')}/km total abaixo da meta mínima.`
    );
  }

  if (offer.fare < config.rules.minFare) {
    negativeSignals += 1;
    reasons.push(
      `Tarifa de ${formatBRL(offer.fare)} abaixo do piso mínimo (${formatBRL(config.rules.minFare)}).`
    );
  }

  if (offer.pickupKm > config.rules.maxPickupKm * 1.25) {
    negativeSignals += 2;
    reasons.push(
      `Busca longa de ${formatKm(offer.pickupKm)} excede seu limite (${formatKm(config.rules.maxPickupKm)}).`
    );
  } else if (offer.pickupKm > config.rules.maxPickupKm) {
    borderlineSignals += 1;
    reasons.push(
      `Deslocamento até o cliente (${formatKm(offer.pickupKm)}) um pouco acima do ideal.`
    );
  } else {
    reasons.push(`Busca curta até o passageiro (${formatKm(offer.pickupKm)}).`);
  }

  if (offer.passengerRating < config.rules.minPassengerRating) {
    negativeSignals += 1;
    reasons.push(
      `Nota do passageiro (${offer.passengerRating.toFixed(2)}) abaixo de ${config.rules.minPassengerRating.toFixed(2)}.`
    );
  }

  if (netPerHour < config.rules.minNetPerHour * 0.85) {
    negativeSignals += 1;
    reasons.push(
      `Rendimento líquido estimado de ${formatBRL(netPerHour)}/h abaixo da meta.`
    );
  } else if (netPerHour >= config.rules.minNetPerHour) {
    reasons.push(`Bom ritmo de ganho líquido (${formatBRL(netPerHour)}/h).`);
  } else {
    borderlineSignals += 1;
  }

  if (netProfit <= 0) {
    negativeSignals += 3;
    reasons.push('Corrida dá prejuízo após descontar combustível e desgaste.');
  }

  let verdict: RideVerdict = 'good';
  if (negativeSignals >= 2) {
    verdict = 'bad';
  } else if (negativeSignals === 1 || borderlineSignals >= 1) {
    verdict = 'borderline';
  }

  const riderLabel = isMoto ? 'piloto' : 'motorista';

  const driverSummary =
    verdict === 'good'
      ? `Vale a pena para o ${riderLabel}: bom retorno por km rodado e lucro líquido sólido.`
      : verdict === 'borderline'
        ? 'Corrida no limite: avalie o trânsito ou destino antes de confirmar.'
        : `Corrida ruim para o ${riderLabel}: quilometragem total não compensa seus custos.`;

  let passengerPerspective = '';
  if (
    offer.pickupMinutes <= 5 &&
    (!offer.surgeMultiplier || offer.surgeMultiplier <= 1.3)
  ) {
    passengerPerspective = isMoto
      ? 'Boa para o cliente: embarque rápido e deslocamento ágil de moto.'
      : 'Boa para o cliente: embarque rápido e tarifa equilibrada sem dinâmica alta.';
  } else if (offer.pickupMinutes > 8) {
    passengerPerspective =
      'Espera longa para o cliente: deslocamento até o embarque passa de 8 minutos.';
  } else if (offer.surgeMultiplier && offer.surgeMultiplier > 1.3) {
    passengerPerspective = `Tarifa dinâmica (${offer.surgeMultiplier.toFixed(1)}x) elevada para o cliente, favorável ao ${riderLabel}.`;
  } else {
    passengerPerspective =
      'Equilibrada para o cliente: tempo de chegada moderado e trajeto direto.';
  }

  const recommendedAction =
    verdict === 'good'
      ? config.automation.goodAction
      : verdict === 'borderline'
        ? config.automation.borderlineAction
        : config.automation.badAction;

  return {
    totalKm,
    totalMinutes,
    grossPerKmTotal,
    grossPerKmTripOnly,
    fuelCost,
    maintenanceCost,
    totalOperationalCost,
    netProfit,
    netPerKm,
    netPerHour,
    verdict,
    driverSummary,
    passengerPerspective,
    reasons,
    recommendedAction,
  };
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function formatKm(km: number): string {
  return `${km.toFixed(1).replace('.', ',')} km`;
}

export interface PresetScenario {
  key: string;
  label: string;
  description: string;
  offer: Omit<RideOffer, 'id' | 'createdAt'>;
}

export const RIDE_SCENARIOS: PresetScenario[] = [
  {
    key: 'excellent_uber',
    label: 'Corrida Excelente',
    description: 'Busca curta e alto R$/km',
    offer: {
      platform: 'uber',
      category: 'UberX',
      fare: 26.8,
      pickupKm: 1.1,
      pickupMinutes: 3,
      tripKm: 9.4,
      tripMinutes: 19,
      passengerName: 'Mariana Costa',
      passengerRating: 4.94,
      pickupAddress: 'Av. Paulista, 1420 — Bela Vista',
      destinationAddress: 'Rua Oscar Freire, 810 — Pinheiros',
      paymentMethod: 'Cartão',
    },
  },
  {
    key: 'trap_99',
    label: 'Pegadinha (Busca Longa)',
    description: 'Tarifa parece boa, mas busca é longe',
    offer: {
      platform: '99',
      category: '99Pop',
      fare: 19.5,
      pickupKm: 4.8,
      pickupMinutes: 12,
      tripKm: 8.6,
      tripMinutes: 20,
      passengerName: 'Lucas Andrade',
      passengerRating: 4.68,
      pickupAddress: 'Rua Domingos de Morais, 2100 — Vila Mariana',
      destinationAddress: 'Av. Santo Amaro, 3400 — Brooklin',
      paymentMethod: 'Pix',
    },
  },
  {
    key: 'cheap_short_uber',
    label: 'Curta Barata',
    description: 'R$/km baixo e tarifa mínima',
    offer: {
      platform: 'uber',
      category: 'UberX',
      fare: 7.4,
      pickupKm: 1.8,
      pickupMinutes: 6,
      tripKm: 3.4,
      tripMinutes: 11,
      passengerName: 'Rafael Souza',
      passengerRating: 4.81,
      pickupAddress: 'Rua Augusta, 2290 — Cerqueira César',
      destinationAddress: 'Praça da República, 140 — Centro',
      paymentMethod: 'Dinheiro',
    },
  },
  {
    key: 'surge_99',
    label: 'Dinâmica 99',
    description: 'Multiplicador 1.5x em trajeto médio',
    offer: {
      platform: '99',
      category: '99Plus',
      fare: 42.9,
      pickupKm: 1.6,
      pickupMinutes: 5,
      tripKm: 13.8,
      tripMinutes: 26,
      passengerName: 'Camila Ferreira',
      passengerRating: 4.97,
      pickupAddress: 'Shopping Ibirapuera — Moema',
      destinationAddress: 'Av. Eng. Luís Carlos Berrini, 1050',
      surgeMultiplier: 1.5,
      paymentMethod: 'Cartão',
    },
  },
  {
    key: 'borderline_comfort',
    label: 'No Limite (Comfort)',
    description: 'Valor próximo da meta mínima',
    offer: {
      platform: 'uber',
      category: 'Comfort',
      fare: 28.4,
      pickupKm: 2.6,
      pickupMinutes: 7,
      tripKm: 12.8,
      tripMinutes: 25,
      passengerName: 'Bruno Almeida',
      passengerRating: 4.86,
      pickupAddress: 'Av. Rebouças, 3000 — Pinheiros',
      destinationAddress: 'Av. Faria Lima, 4200 — Itaim Bibi',
      paymentMethod: 'Cartão',
    },
  },
];

export const MOTO_SCENARIOS: PresetScenario[] = [
  {
    key: 'moto_excellent_uber',
    label: 'Uber Moto Boa',
    description: 'Busca curta e ótimo ganho/km',
    offer: {
      platform: 'uber',
      category: 'Uber Moto',
      fare: 13.5,
      pickupKm: 0.9,
      pickupMinutes: 2,
      tripKm: 6.4,
      tripMinutes: 11,
      passengerName: 'Mariana Costa',
      passengerRating: 4.92,
      pickupAddress: 'Av. Paulista, 1420 — Bela Vista',
      destinationAddress: 'Rua Oscar Freire, 810 — Pinheiros',
      paymentMethod: 'Pix',
    },
  },
  {
    key: 'moto_trap_99',
    label: '99Moto Busca Longa',
    description: 'Busca de 3,9 km derruba o R$/km',
    offer: {
      platform: '99',
      category: '99Moto',
      fare: 10.2,
      pickupKm: 3.9,
      pickupMinutes: 8,
      tripKm: 5.8,
      tripMinutes: 10,
      passengerName: 'Lucas Andrade',
      passengerRating: 4.64,
      pickupAddress: 'Rua Domingos de Morais, 2100 — Vila Mariana',
      destinationAddress: 'Av. Santo Amaro, 3400 — Brooklin',
      paymentMethod: 'Cartão',
    },
  },
  {
    key: 'moto_cheap_uber',
    label: 'Moto Muito Barata',
    description: 'Tarifa abaixo do piso mínimo',
    offer: {
      platform: 'uber',
      category: 'Uber Moto',
      fare: 4.9,
      pickupKm: 1.5,
      pickupMinutes: 4,
      tripKm: 3.2,
      tripMinutes: 7,
      passengerName: 'Rafael Souza',
      passengerRating: 4.8,
      pickupAddress: 'Rua Augusta, 2290 — Cerqueira César',
      destinationAddress: 'Praça da República, 140 — Centro',
      paymentMethod: 'Dinheiro',
    },
  },
  {
    key: 'moto_flash_99',
    label: 'Entrega Moto Dinâmica',
    description: '99Entrega Moto com dinâmica 1.4x',
    offer: {
      platform: '99',
      category: '99Entrega Moto',
      fare: 21.8,
      pickupKm: 1.2,
      pickupMinutes: 3,
      tripKm: 9.6,
      tripMinutes: 15,
      passengerName: 'Camila Ferreira',
      passengerRating: 4.96,
      pickupAddress: 'Shopping Ibirapuera — Moema',
      destinationAddress: 'Av. Eng. Luís Carlos Berrini, 1050',
      surgeMultiplier: 1.4,
      paymentMethod: 'Pix',
    },
  },
  {
    key: 'moto_flash_uber',
    label: 'Flash Moto No Limite',
    description: 'Entrega rápida próxima da meta',
    offer: {
      platform: 'uber',
      category: 'Uber Flash Moto',
      fare: 12.6,
      pickupKm: 2.1,
      pickupMinutes: 5,
      tripKm: 8.4,
      tripMinutes: 14,
      passengerName: 'Bruno Almeida',
      passengerRating: 4.85,
      pickupAddress: 'Av. Rebouças, 3000 — Pinheiros',
      destinationAddress: 'Av. Faria Lima, 4200 — Itaim Bibi',
      paymentMethod: 'Cartão',
    },
  },
];

export function getScenariosForVehicle(
  vehicleType: VehicleType
): PresetScenario[] {
  return vehicleType === 'moto' ? MOTO_SCENARIOS : RIDE_SCENARIOS;
}

const RANDOM_STREETS = [
  'Av. Paulista, 900 — Bela Vista',
  'Rua Haddock Lobo, 595 — Jardins',
  'Av. Ipiranga, 200 — Centro',
  'Rua Vergueiro, 3185 — Vila Mariana',
  'Av. Brigadeiro Faria Lima, 2277',
  'Rua Teodoro Sampaio, 1120 — Pinheiros',
  'Av. dos Bandeirantes, 4150 — Planalto',
  'Rua Voluntários da Pátria, 1800 — Santana',
  'Av. Morumbi, 7200 — Morumbi',
  'Rua da Consolação, 1500 — Consolação',
];

const RANDOM_NAMES = [
  'Gabriel Silva',
  'Juliana Mendes',
  'Thiago Oliveira',
  'Beatriz Santos',
  'Felipe Rocha',
  'Larissa Lima',
  'Eduardo Martins',
  'Amanda Ribeiro',
];

export function generateRandomRideOffer(
  preferredPlatform?: 'uber' | '99',
  vehicleType: VehicleType = 'carro'
): RideOffer {
  const platform: 'uber' | '99' =
    preferredPlatform ?? (Math.random() > 0.45 ? 'uber' : '99');

  const categories =
    vehicleType === 'moto'
      ? platform === 'uber'
        ? ['Uber Moto', 'Uber Flash Moto', 'Uber Moto']
        : ['99Moto', '99Entrega Moto', '99Moto']
      : platform === 'uber'
        ? ['UberX', 'Comfort', 'UberX']
        : ['99Pop', '99Plus', '99Negocia'];

  const category = categories[Math.floor(Math.random() * categories.length)];

  const pickupKm = Number(
    (vehicleType === 'moto'
      ? 0.5 + Math.random() * 3.1
      : 0.6 + Math.random() * 3.8
    ).toFixed(1)
  );
  const pickupMinutes = Math.max(
    2,
    Math.round(pickupKm * (vehicleType === 'moto' ? 1.9 : 2.7) + 1)
  );
  const tripKm = Number(
    (vehicleType === 'moto'
      ? 1.8 + Math.random() * 11.5
      : 2.5 + Math.random() * 16.5
    ).toFixed(1)
  );
  const tripMinutes = Math.max(
    5,
    Math.round(tripKm * (vehicleType === 'moto' ? 1.55 : 2.2) + 2)
  );

  const qualityRoll = Math.random();
  const baseRate =
    vehicleType === 'moto'
      ? qualityRoll > 0.56
        ? 1.45 + Math.random() * 0.65
        : qualityRoll > 0.3
          ? 1.15 + Math.random() * 0.25
          : 0.72 + Math.random() * 0.35
      : qualityRoll > 0.58
        ? 2.05 + Math.random() * 0.85
        : qualityRoll > 0.32
          ? 1.65 + Math.random() * 0.35
          : 1.05 + Math.random() * 0.45;

  const minFloor = vehicleType === 'moto' ? 4.8 : 6.9;
  const fare = Number(
    Math.max(minFloor, (pickupKm + tripKm) * baseRate).toFixed(2)
  );
  const passengerRating = Number((4.55 + Math.random() * 0.44).toFixed(2));

  const startIdx = Math.floor(Math.random() * RANDOM_STREETS.length);
  let endIdx = Math.floor(Math.random() * RANDOM_STREETS.length);
  if (endIdx === startIdx) {
    endIdx = (startIdx + 3) % RANDOM_STREETS.length;
  }

  const payments: Array<'Cartão' | 'Pix' | 'Dinheiro'> = [
    'Cartão',
    'Pix',
    'Dinheiro',
  ];

  const surgeThreshold = vehicleType === 'moto' ? 1.85 : 2.45;

  return {
    id: `ride_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    platform,
    category,
    fare,
    pickupKm,
    pickupMinutes,
    tripKm,
    tripMinutes,
    passengerName:
      RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)],
    passengerRating,
    pickupAddress: RANDOM_STREETS[startIdx],
    destinationAddress: RANDOM_STREETS[endIdx],
    surgeMultiplier:
      baseRate > surgeThreshold
        ? Number((1.3 + Math.random() * 0.4).toFixed(1))
        : undefined,
    paymentMethod: payments[Math.floor(Math.random() * payments.length)],
    createdAt: Date.now(),
  };
}

export function parseRideOfferText(rawText: string): Partial<RideOffer> {
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  const lower = normalized.toLowerCase();

  const platform: 'uber' | '99' | undefined = lower.includes('99')
    ? '99'
    : lower.includes('uber')
      ? 'uber'
      : undefined;

  let category: string | undefined;
  if (lower.includes('flash moto')) category = 'Uber Flash Moto';
  else if (lower.includes('uber moto')) category = 'Uber Moto';
  else if (lower.includes('99entrega')) category = '99Entrega Moto';
  else if (lower.includes('99moto') || lower.includes('99 moto'))
    category = '99Moto';
  else if (lower.includes('comfort')) category = 'Comfort';
  else if (lower.includes('99plus')) category = '99Plus';
  else if (lower.includes('99pop')) category = '99Pop';
  else if (lower.includes('uberx')) category = 'UberX';

  const fareMatch = normalized.match(/R\$\s*(\d{1,4}(?:[.,]\d{1,2})?)/i);
  const fare = fareMatch
    ? parseFloat(fareMatch[1].replace(',', '.'))
    : undefined;

  const kmMatches = [
    ...normalized.matchAll(/(\d{1,3}(?:[.,]\d{1,2})?)\s*km/gi),
  ].map((m) => parseFloat(m[1].replace(',', '.')));

  const minMatches = [
    ...normalized.matchAll(/(\d{1,3})\s*(?:min|m\b)/gi),
  ].map((m) => parseInt(m[1], 10));

  const ratingMatch = normalized.match(/\b([34][.,]\d{1,2}|5[.,]0{1,2})\b/);
  const passengerRating = ratingMatch
    ? parseFloat(ratingMatch[1].replace(',', '.'))
    : undefined;

  return {
    platform,
    category,
    fare,
    pickupKm: kmMatches[0],
    tripKm: kmMatches[1] ?? kmMatches[0],
    pickupMinutes: minMatches[0],
    tripMinutes: minMatches[1] ?? minMatches[0],
    passengerRating,
  };
}
