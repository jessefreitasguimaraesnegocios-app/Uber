export type AppPlatform = 'uber' | '99';

export type VehicleType = 'carro' | 'moto';

export type FuelType = 'gasolina' | 'etanol' | 'gnv' | 'eletrico';

export type GoodRideAction = 'auto_accept' | 'highlight_only';
export type BorderlineRideAction = 'let_ring' | 'auto_decline';
export type BadRideAction = 'auto_decline' | 'let_ring' | 'silent_dismiss';

export type RideVerdict = 'good' | 'borderline' | 'bad';

export type ResolutionStatus =
  | 'accepted_auto'
  | 'accepted_manual'
  | 'declined_auto'
  | 'declined_manual'
  | 'ignored_ring';

export interface VehicleConfig {
  vehicleType: VehicleType;
  carModel: string;
  fuelType: FuelType;
  odometerKm: number;
  kmPerLiter: number;
  fuelPrice: number;
  maintenancePerKm: number;
  autoWearAdjustment: boolean;
}

export interface ProfitabilityRules {
  minPerKmTotal: number;
  minFare: number;
  maxPickupKm: number;
  minPassengerRating: number;
  minNetPerHour: number;
  monitorUber: boolean;
  monitor99: boolean;
}

export interface AutomationRules {
  assistantEnabled: boolean;
  overlayVisible: boolean;
  goodAction: GoodRideAction;
  borderlineAction: BorderlineRideAction;
  badAction: BadRideAction;
  autoActionDelaySec: number;
  soundEnabled: boolean;
}

export interface VehicleRuleSnapshot {
  vehicle: VehicleConfig;
  rules: ProfitabilityRules;
}

export interface DriverConfig {
  vehicle: VehicleConfig;
  rules: ProfitabilityRules;
  automation: AutomationRules;
  savedProfiles?: Partial<Record<VehicleType, VehicleRuleSnapshot>>;
}

export interface RideOffer {
  id: string;
  platform: AppPlatform;
  category: string;
  fare: number;
  pickupKm: number;
  pickupMinutes: number;
  tripKm: number;
  tripMinutes: number;
  passengerName: string;
  passengerRating: number;
  pickupAddress: string;
  destinationAddress: string;
  surgeMultiplier?: number;
  paymentMethod: 'Cartão' | 'Pix' | 'Dinheiro';
  stops?: number;
  createdAt: number;
}

export interface RideEvaluation {
  totalKm: number;
  totalMinutes: number;
  grossPerKmTotal: number;
  grossPerKmTripOnly: number;
  fuelCost: number;
  maintenanceCost: number;
  totalOperationalCost: number;
  netProfit: number;
  netPerKm: number;
  netPerHour: number;
  verdict: RideVerdict;
  driverSummary: string;
  passengerPerspective: string;
  reasons: string[];
  recommendedAction: GoodRideAction | BorderlineRideAction | BadRideAction;
}

export interface RideLogEntry {
  id: string;
  offer: RideOffer;
  evaluation: RideEvaluation;
  resolution: ResolutionStatus;
  resolvedAt: number;
}
