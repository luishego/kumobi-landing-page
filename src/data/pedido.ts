// Canales de pedido, en un solo lugar para el Hero, la barra flotante y el Nodo.
export const pedido = {
  rappi: 'https://www.rappi.com.mx/restaurantes/1930439887-kumobi?csr=true',
  whatsapp: 'https://api.whatsapp.com/send/?phone=525520785014&text&type=phone_number&app_absent=1',
  mapa: 'https://maps.app.goo.gl/4TJTvgWNY6NFaKVv7',
};

// Ventana operativa en hora de CDMX. 0 = domingo. [abre, cierra) en horas.
export const horario: Record<number, [number, number] | null> = {
  0: [13, 20],
  1: null,
  2: [13, 22],
  3: [13, 22],
  4: [13, 22],
  5: [13, 22],
  6: [13, 22],
};
