// dataProcessor.js (CORREGIDO Y FINAL)

// Función auxiliar para convertir valores a números de manera segura
function safeParseFloat(value) {
  if (typeof value === 'string') {
      // Limpia cualquier signo de moneda (S/, $) y comas
      value = value.replace(/[^0-9.-]+/g, ""); 
  }
  return parseFloat(value) || 0; // Devuelve 0 si no es un número válido
}

// Función para recrear la columna de Rango de Alcance
function calculateRange(avanceDecimal) {
  if (avanceDecimal >= 1.00) return '[100% - 120%]';
  if (avanceDecimal >= 0.70) return '[70% - 100%]';
  if (avanceDecimal >= 0.50) return '[50% - 70%]';
  if (avanceDecimal >= 0.30) return '[30% - 50%]';
  if (avanceDecimal >= 0.15) return '[15% - 30%]';
  return '[0% - 15%]';
}

function processNewData(rawData) {
  // Manejo de datos vacíos
  if (!rawData || rawData.length === 0) {
      return initialData;
  }
  
  let totalAvance = 0;
  let totalObjetivo = 0;
  let totalPagos = 0;
  let bajoCumplimientoCount = 0;
  
  const processedRecords = rawData.map(row => {
      // --- 1. NORMALIZACIÓN Y CÁLCULO CLAVE ---
      
      // Usar los nombres de columna tal como vienen del Excel (por defecto)
      const objetivo = safeParseFloat(row.objetivo);
      const pagosMes = safeParseFloat(row.pagos_mes);
      const meses_empresa = safeParseFloat(row.meses_empresa); // Para el filtro de antigüedad
      
      // CÁLCULO PRINCIPAL: Avance Meta (usando Pagos/Objetivo)
      const avanceMetaDecimal = (objetivo > 0) ? (pagosMes / objetivo) : 0;
      
      row.avance_meta_decimal = avanceMetaDecimal; 
      row.Rango_Alcance = calculateRange(avanceMetaDecimal);
      row.meses_empresa = meses_empresa;

      // --- 2. CÁLCULO PARA KPIS AGREGADOS ---
      totalObjetivo += objetivo;
      totalPagos += pagosMes;
      totalAvance += avanceMetaDecimal;
      
      if (avanceMetaDecimal <= 0.50) {
          bajoCumplimientoCount++;
      }
      
      return row;
  });

  // --- CÁLCULO DE KPIS FINALES ---
  const totalRegistros = processedRecords.length;
  const avgAvance = (totalAvance / totalRegistros) * 100;
  const altoCumplimientoCount = totalRegistros - bajoCumplimientoCount;

  const kpisFinales = {
      avance: avgAvance.toFixed(1) + '%',
      meta: 'S/ ' + (totalObjetivo / 1000).toFixed(0) + 'K',
      recaudado: 'S/ ' + (totalPagos / 1000).toFixed(0) + 'K',
      bajo: ((bajoCumplimientoCount / totalRegistros) * 100).toFixed(1) + '%',
      alto: ((altoCumplimientoCount / totalRegistros) * 100).toFixed(1) + '%'
  };

  // --- GENERACIÓN DE TABLAS TOP 5 / BOTTOM 5 ---
  const sortedRecords = [...processedRecords].sort((a, b) => 
      b.avance_meta_decimal - a.avance_meta_decimal
  );

  const top5 = sortedRecords.slice(0, 5).map(r => ({
      asesor: r.nombre_asesor,
      avance: (r.avance_meta_decimal * 100).toFixed(1)
  }));
  
  const bottom5 = sortedRecords.slice(-5).map(r => ({
      asesor: r.nombre_asesor,
      avance: (r.avance_meta_decimal * 100).toFixed(1)
  })).sort((a, b) => parseFloat(a.avance) - parseFloat(b.avance)); // Asegura orden ascendente

  // --- GENERAR DATOS ÚNICOS PARA FILTROS ---
  const uniqueSupervisors = [...new Set(processedRecords.map(r => r.supervisor).filter(Boolean))];
  const uniqueCarteras = [...new Set(processedRecords.map(r => r.cartera).filter(Boolean))];


  // El objeto final que se envía a dashboard.ejs
  return {
      kpis: kpisFinales,
      top5: top5,
      bottom5: bottom5,
      fullRecords: processedRecords, // Contiene todas las filas procesadas
      uniqueSupervisors: uniqueSupervisors,
      uniqueCarteras: uniqueCarteras
  };
}

// Datos iniciales seguros
const initialData = {
  kpis: { avance: '0.0%', meta: 'S/ 0K', recaudado: 'S/ 0K', bajo: '0.0%', alto: '0.0%' },
  top5: [],
  bottom5: [],
  fullRecords: [],
  uniqueSupervisors: [],
  uniqueCarteras: []
};

module.exports = { initialData, processNewData, calculateRange };