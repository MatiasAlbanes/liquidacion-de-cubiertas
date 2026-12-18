import type { TireProduct } from '../types/catalog';

export interface ParsedTireSize {
  widthMm: number;
  aspectRatio: number;
  rimInches: number;
  sidewallMm: number;
  overallDiameterMm: number;
}

export interface TireDetailInfo {
  displayBrand: string;
  origin: string;
  usage: string;
  speedRating: string;
  construction: string;
  summary: string;
  certifications: string;
  compatibleVehicles: string[];
  parsedSize: ParsedTireSize | null;
}

export function parseTireSize(size: string): ParsedTireSize | null {
  const match = size.match(/(\d{3})\s*\/\s*(\d{2})\s*R\s*(\d{2})/i);
  if (!match) return null;
  const widthMm = Number(match[1]);
  const aspectRatio = Number(match[2]);
  const rimInches = Number(match[3]);
  const sidewallMm = Math.round((widthMm * aspectRatio) / 100);
  const overallDiameterMm = Math.round(rimInches * 25.4 + sidewallMm * 2);
  return { widthMm, aspectRatio, rimInches, sidewallMm, overallDiameterMm };
}

const COMPATIBLE_VEHICLES_BY_SIZE: Record<string, string[]> = {
  '165/70 R13': ['Fiat Uno / Palio Fire', 'Renault Clio Mio', 'Chevrolet Corsa Classic', 'VW Gol Power', 'Ford Ka'],
  '175/70 R13': ['VW Gol / Saveiro', 'Fiat Siena / Palio', 'Chevrolet Classic / Celta', 'Renault Kangoo base'],
  '185/70 R13': ['VW Gol / Senda', 'Renault 19 / Megane base', 'Ford Escort', 'Peugeot 405'],
  '165/70 R14': ['VW Up!', 'Toyota Etios base', 'Fiat Mobi', 'Renault Kwid / Sandero base'],
  '175/65 R14': ['VW Gol Trend', 'Chevrolet Corsa / Prisma Joy', 'Fiat Palio / Grand Siena', 'Renault Clio / Logan', 'Ford Fiesta / Ka'],
  '185/65 R14': ['Peugeot 206 / 207', 'Citroën C3', 'Renault Kangoo / Symbol', 'Fiat Strada / Siena', 'Chevrolet Onix Joy'],
  '185/70 R14': ['Honda Civic (ant.)', 'Nissan Tiida', 'Toyota Corolla (ant.)', 'Chevrolet Astra / Meriva'],
  '185/60 R15': ['VW Polo / Virtus / Fox', 'Toyota Yaris / Etios XLS', 'Fiat Cronos / Argo', 'Chevrolet Onix / Prisma', 'Ford Fiesta Kinetic'],
  '185/65 R15': ['Peugeot 208', 'Citroën C3 / C-Elysée', 'Renault Sandero / Logan', 'Nissan Versa / March', 'Fiat Cronos'],
  '195/55 R15': ['VW Fox / Suran / Gol Highline', 'Peugeot 207 / 208', 'Fiat Punto', 'Ford Fiesta', 'Chevrolet Agile'],
  '195/60 R15': ['Ford Focus / EcoSport (1ra gen.)', 'Toyota Corolla', 'Chevrolet Astra / Cobalt', 'Renault Megane II', 'Honda Civic'],
  '205/60 R15': ['VW Bora / Golf IV', 'Renault Fluence / Scenic', 'Peugeot 307 / 406', 'Ford Mondeo', 'Chevrolet Vectra'],
  '205/65 R15': ['Renault Duster / Kangoo Stepway', 'Ford EcoSport', 'Toyota Innova', 'Peugeot Partner Patagónica', 'Citroën Berlingo'],
  '195/50 R16': ['Ford Fiesta Kinetic Titanium', 'Fiat Punto Sporting', 'Peugeot 208 Feline / GT', 'Chevrolet Sonic'],
  '195/60 R16': ['Fiat Pulse / Strada', 'Peugeot 2008', 'Citroën C3 Aircross', 'Chevrolet Spin Activ', 'Renault Stepway'],
  '205/55 R16': ['Toyota Corolla', 'VW Golf / Vento', 'Ford Focus III', 'Peugeot 308 / 408', 'Chevrolet Cruze', 'Honda Civic'],
  '205/60 R16': ['Ford EcoSport KD', 'Renault Fluence / Captur', 'VW T-Cross', 'Citroën C4 Cactus', 'Peugeot 2008'],
  '225/65 R16': ['Honda CR-V', 'Toyota RAV4', 'Hyundai Tucson', 'Kia Sportage', 'Renault Koleos', 'Suzuki Grand Vitara'],
  '225/45 R17': ['VW Golf / Vento GLI', 'Audi A3', 'BMW Serie 1 / 3', 'Peugeot 308 / 408 Sport', 'Mercedes-Benz Clase A / C'],
  '235/60 R17': ['Hyundai Santa Fe / Tucson', 'Kia Sorento / Sportage', 'Honda CR-V', 'Chevrolet Captiva', 'Ford Kuga'],
};

function getBrandModelProfile(
  product: TireProduct
): Omit<TireDetailInfo, 'compatibleVehicles' | 'parsedSize'> {
  const brand = product.brand.trim().toLowerCase();
  const model = product.model.trim().toLowerCase();
  const isSuv = product.category.toLowerCase().includes('suv');

  if (brand === 'fate') {
    if (model.includes('prestiva')) {
      return {
        displayBrand: 'Fate Prestiva',
        origin: 'Argentina (San Fernando, Bs. As.)',
        usage: 'Auto · Ciudad y ruta',
        speedRating: 'T (190 km/h) / H (210 km/h)',
        construction: 'Doble cintura de acero · banda simétrica · máx. 44 psi',
        summary: 'Cubierta nacional para autos compactos, de desgaste parejo y buena resistencia en calles urbanas.',
        certifications: 'CHAS / IRAM',
      };
    }

    if (model.includes('maxi')) {
      return {
        displayBrand: 'Fate Maxisport',
        origin: 'Argentina (San Fernando, Bs. As.)',
        usage: 'Auto · Ciudad y ruta (versiones M+S)',
        speedRating: 'T (190 km/h) / H (210 km/h)',
        construction: 'Banda simétrica flexible con canales de drenaje',
        summary: 'Línea clásica de pasajeros con buen andar en asfalto, drenaje de agua en lluvia y alto kilometraje.',
        certifications: 'CHAS / IRAM',
      };
    }

    if (model.includes('ar440')) {
      return {
        displayBrand: 'Fate AR-440',
        origin: 'Argentina (San Fernando, Bs. As.)',
        usage: 'Familiar / SUV · Asfalto (M+S)',
        speedRating: 'T (hasta 190 km/h)',
        construction: 'Tecnología SST® · banda simétrica · máx. 44 psi',
        summary: 'Radial para familiares y SUV medianos con foco en estabilidad en ruta, frenado firme y bajo ruido.',
        certifications: 'CHAS / IRAM · M+S',
      };
    }

    if (model.includes('ar35')) {
      return {
        displayBrand: 'Fate Advance AR-35',
        origin: 'Argentina (San Fernando, Bs. As.)',
        usage: 'Auto · Ciudad y ruta (M+S)',
        speedRating: 'T / H / V (190 a 240 km/h)',
        construction: 'Línea Advance® · surcos profundos de drenaje · máx. 44 psi',
        summary: 'Gama intermedia de Fate con respuesta precisa en curva, buen agarre en piso mojado y marcha silenciosa.',
        certifications: 'CHAS / IRAM · M+S',
      };
    }

    return {
      displayBrand: `Fate ${product.model}`.trim(),
      origin: 'Argentina (San Fernando, Bs. As.)',
      usage: 'Auto · Uso diario en ciudad y ruta',
      speedRating: 'T (190 km/h) / H (210 km/h)',
      construction: 'Radial con cintura de acero · canales longitudinales',
      summary: 'Cubierta de fabricación nacional pensada para uso cotidiano y durabilidad pareja.',
      certifications: 'CHAS / IRAM',
    };
  }

  if (brand === 'dunlop') {
    return {
      displayBrand: 'Dunlop',
      origin: 'Grupo Sumitomo Rubber (Japón / marca británica)',
      usage: 'Auto · Ciudad y ruta (gama media-alta)',
      speedRating: 'T / H / V (190 a 240 km/h)',
      construction: 'Compuesto con sílice · hombros rígidos (SP Touring / FM800)',
      summary: 'Marca de equipo original (Toyota, VW, Audi) destacada por su frenado en mojado y precisión en ruta.',
      certifications: 'DOT / ECE / INMETRO / CHAS',
    };
  }

  if (brand === 'kumo' || brand === 'kumho') {
    if (isSuv) {
      return {
        displayBrand: 'Kumho Tire (SUV)',
        origin: 'Corea del Sur',
        usage: 'SUV / Crossover · Asfalto y ruta (H/T)',
        speedRating: 'H (210 km/h) / V (240 km/h)',
        construction: 'Estructura reforzada SUV · 4 canales de drenaje (línea Crugen)',
        summary: 'Fabricante surcoreano de equipo original; en SUV sobresale por su andar silencioso y estabilidad con carga.',
        certifications: 'DOT / ECE / ISO / CHAS',
      };
    }

    return {
      displayBrand: 'Kumho Tire',
      origin: 'Corea del Sur',
      usage: 'Auto · Ciudad y ruta (gama media-alta)',
      speedRating: 'T / H / V (190 a 240 km/h)',
      construction: 'Baja resistencia al rodamiento · bloques de paso variable',
      summary: 'Proveedor original de automotrices coreanas y alemanas; combina andar suave, poco ruido y buen agarre en lluvia.',
      certifications: 'DOT / ECE / ISO / CHAS',
    };
  }

  if (brand === 'triangle') {
    const isSportLowProfile = product.rim === 'R17';
    return {
      displayBrand: 'Triangle Tyre',
      origin: 'China (Shandong · desde 1976)',
      usage: isSportLowProfile ? 'Auto · Perfil bajo deportivo' : 'Auto · Uso diario económico',
      speedRating: isSportLowProfile ? 'W / Y (270+ km/h)' : 'T (190 km/h) / H (210 km/h)',
      construction: isSportLowProfile
        ? 'Banda asimétrica · nervio central continuo (Sportex)'
        : 'Banda simétrica de 3–4 canales (Protract TE301 / TE307)',
      summary: isSportLowProfile
        ? 'Opción accesible en perfil bajo R17 con buen apoyo lateral en asfalto.'
        : 'Fabricante chino de amplia presencia en Argentina; opción económica y cumplidora para manejo cotidiano.',
      certifications: 'DOT / ECE / INMETRO / CHAS',
    };
  }

  return {
    displayBrand: 'Firemax',
    origin: 'China (Shandong · Sunfulcess Group)',
    usage: `${product.category} · Uso diario económico`,
    speedRating: 'T / H / V (190 a 240 km/h)',
    construction: '4 surcos de drenaje · paso variable · UTQG ref. 400 A A (FM316)',
    summary: 'Marca económica muy difundida en Argentina por su precio accesible, andar tranquilo y buen drenaje en lluvia.',
    certifications: 'ISO 9001 / DOT / ECE / CHAS',
  };
}

export function getTireDetailInfo(product: TireProduct): TireDetailInfo {
  const profile = getBrandModelProfile(product);
  const parsedSize = parseTireSize(product.size);
  const normalizedSize = product.size.trim().toUpperCase();
  const compatibleVehicles = COMPATIBLE_VEHICLES_BY_SIZE[normalizedSize] ?? [
    `Vehículos con rodado ${product.rim} (${product.size})`,
  ];

  return {
    ...profile,
    parsedSize,
    compatibleVehicles,
  };
}
